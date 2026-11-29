const { db } = require("../config/firebaseAdmin");
const { FieldValue } = require("firebase-admin/firestore");
const { AMBANG_BATAS, nilaiJawaban } = require("../services/fuzzyMatchEngine");

const CACHE_METADATA_MS = 5 * 60 * 1000;
const CACHE_SOAL_MS = 10 * 60 * 1000;
const cacheMetadata = new Map();
const cacheSoal = new Map();

function ambilCache(cache, kunci, ttl) {
  const entri = cache.get(kunci);
  if (!entri) return undefined;
  if (Date.now() - entri.waktu > ttl) {
    cache.delete(kunci);
    return undefined;
  }
  return entri.nilai;
}

function simpanCache(cache, kunci, nilai) {
  cache.set(kunci, { waktu: Date.now(), nilai });
}

async function ambilMetadata() {
  const cache = ambilCache(cacheMetadata, "susunKosakata", CACHE_METADATA_MS);
  if (cache !== undefined) return cache;

  const metadata = await db.collection("KosakataMeta").doc("susunKosakata").get();
  const nilai = metadata.exists ? metadata.data() : null;
  simpanCache(cacheMetadata, "susunKosakata", nilai);
  return nilai;
}

async function ambilKosakata(fieldNomor, nomor) {
  const kunci = `${fieldNomor}:${nomor}`;
  const cache = ambilCache(cacheSoal, kunci, CACHE_SOAL_MS);
  if (cache !== undefined) return cache;

  const snap = await db.collection("Kosakata").where(fieldNomor, "==", nomor).limit(1).get();
  if (snap.empty) return null;

  const doc = snap.docs[0];
  const nilai = { id: doc.id, data: doc.data() };
  simpanCache(cacheSoal, kunci, nilai);
  return nilai;
}

function acakHuruf(kata) {
  const huruf = kata.split("");
  if (new Set(huruf).size < 2) return huruf;

  let hasil;
  do {
    hasil = [...huruf];
    for (let i = hasil.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [hasil[i], hasil[j]] = [hasil[j], hasil[i]];
    }
  } while (hasil.join("") === kata);
  return hasil;
}

async function getSoal(req, res) {
  try {
    const dasar = db.collection("Kosakata").where("layakKuis", "==", true);
    const uid = req.user.uid;
    const [metadata, pengguna] = await Promise.all([
      ambilMetadata(),
      db.collection("Users").doc(uid).get(),
    ]);

    const progres = Number.isSafeInteger(pengguna.data()?.kosakataPrioritasIndex)
      && pengguna.data().kosakataPrioritasIndex >= 0
      ? pengguna.data().kosakataPrioritasIndex
      : 0;

    let nomor;
    let fieldNomor;
    if (metadata !== null) {
      const konfigurasi = metadata;
      if (
        !Number.isSafeInteger(konfigurasi.jumlahPrioritas)
        || konfigurasi.jumlahPrioritas < 0
        || !Number.isSafeInteger(konfigurasi.jumlahLain)
        || konfigurasi.jumlahLain < 0
      ) {
        console.error("[susunKosakataController.getSoal] Metadata jumlah kuis tidak valid.");
        return res.status(500).json({ error: "InternalServerError", message: "Metadata kosakata kuis tidak valid." });
      }

      const totalPrioritas = konfigurasi.jumlahPrioritas;
      const totalLain = konfigurasi.jumlahLain;
      if (progres < totalPrioritas) {
        fieldNomor = "nomorKuisPrioritas";
        nomor = progres;
      } else if (totalLain > 0) {
        fieldNomor = "nomorKuisLain";
        nomor = Math.floor(Math.random() * totalLain);
      } else if (totalPrioritas > 0) {
        fieldNomor = "nomorKuisPrioritas";
        nomor = Math.floor(Math.random() * totalPrioritas);
      } else {
        return res.status(404).json({ error: "NotFound", message: "Data kosakata belum tersedia." });
      }
    } else {
      const hitungLama = await dasar.count().get();
      const totalLama = hitungLama.data().count;
      if (totalLama === 0) {
        return res.status(404).json({ error: "NotFound", message: "Data kosakata belum tersedia." });
      }
      fieldNomor = "nomorKuis";
      nomor = Math.floor(Math.random() * totalLama);
    }

    const hasil = await ambilKosakata(fieldNomor, nomor);
    if (!hasil) {
      console.error(`[susunKosakataController.getSoal] Nomor kuis ${fieldNomor}=${nomor} tidak ditemukan.`);
      return res.status(500).json({ error: "InternalServerError", message: "Indeks kosakata kuis tidak lengkap." });
    }

    const { id, data: d } = hasil;

    return res.status(200).json({
      data: {
        kosakataId: id,
        kataIndonesia: d.kataIndonesia,
        kategori: d.kategori || null,
        jumlahHuruf: d.kataBatak.length,
        hurufAcak: acakHuruf(d.kataBatak),
      },
    });
  } catch (err) {
    console.error("[susunKosakataController.getSoal]", err);
    return res.status(500).json({ error: "InternalServerError", message: err.message });
  }
}

async function jawabSoal(req, res) {
  try {
    const uid = req.user.uid;
    const { kosakataId, jawaban } = req.body;

    if (typeof kosakataId !== "string" || kosakataId.trim() === "") {
      return res.status(400).json({ error: "BadRequest", message: "Field kosakataId wajib diisi." });
    }
    if (typeof jawaban !== "string" || jawaban.trim() === "") {
      return res.status(400).json({ error: "BadRequest", message: "Field jawaban wajib diisi." });
    }

    const doc = await db.collection("Kosakata").doc(kosakataId.trim()).get();
    if (!doc.exists) {
      return res.status(404).json({ error: "NotFound", message: "Kosakata tidak ditemukan." });
    }
    const kataBenar = doc.data().kataBatak;

    let penilaian;
    try {
      penilaian = nilaiJawaban(jawaban, kataBenar);
    } catch (errMesin) {
      console.error("[susunKosakataController.jawabSoal] Fuzzy Match Engine gagal:", errMesin);
      return res.status(503).json({
        error: "ServiceUnavailable",
        message: "Fuzzy Match Engine tidak merespons. Jawaban tidak dinilai.",
      });
    }

    let tersimpan = true;
    try {
      const ref = db.collection("HasilSusunKosakata").doc();
      const userRef = db.collection("Users").doc(uid);
      const dataKosakata = doc.data();
      await db.runTransaction(async (tx) => {
        const pengguna = await tx.get(userRef);
        const dataPengguna = pengguna.data() || {};
        const progres = Number.isSafeInteger(dataPengguna.kosakataPrioritasIndex)
          && dataPengguna.kosakataPrioritasIndex >= 0
          ? dataPengguna.kosakataPrioritasIndex
          : 0;
        const pembaruan = {};

        if (penilaian.benar) {
          pembaruan.expPoin = FieldValue.increment(5);
          if (dataKosakata.prioritasPdf === true && dataKosakata.nomorKuisPrioritas === progres) {
            pembaruan.kosakataPrioritasIndex = progres + 1;
          }
        }

        tx.set(ref, {
          hasilId: ref.id,
          uid,
          kosakataId: doc.id,
          skor: penilaian.skor,
          prioritasPdf: dataKosakata.prioritasPdf === true,
          diperbaruiPada: new Date().toISOString(),
        });
        if (Object.keys(pembaruan).length > 0) tx.update(userRef, pembaruan);
      });
    } catch (errSimpan) {
      console.error("[susunKosakataController.jawabSoal] gagal menyimpan hasil:", errSimpan);
      tersimpan = false;
    }

    return res.status(200).json({
      data: {
        kosakataId: doc.id,
        skor: penilaian.skor,
        benar: penilaian.benar,
        ambangBatas: AMBANG_BATAS,
        kataBenar,
        tersimpan,
      },
    });
  } catch (err) {
    console.error("[susunKosakataController.jawabSoal]", err);
    return res.status(500).json({ error: "InternalServerError", message: err.message });
  }
}

async function getRingkasan(req, res) {
  try {
    const uid = req.user.uid;
    const snap = await db.collection("HasilSusunKosakata").where("uid", "==", uid).get();

    let totalSkor = 0;
    let skorTertinggi = 0;
    let jumlahBenar = 0;

    snap.forEach((doc) => {
      const skor = Number(doc.data().skor) || 0;
      totalSkor += skor;
      if (skor > skorTertinggi) skorTertinggi = skor;
      if (skor >= AMBANG_BATAS) jumlahBenar += 1;
    });

    const jumlahJawaban = snap.size;

    return res.status(200).json({
      data: {
        jumlahJawaban,
        jumlahBenar,
        skorRataRata: jumlahJawaban > 0 ? Math.round((totalSkor / jumlahJawaban) * 10) / 10 : 0,
        skorTertinggi,
        ambangBatas: AMBANG_BATAS,
      },
    });
  } catch (err) {
    console.error("[susunKosakataController.getRingkasan]", err);
    return res.status(500).json({ error: "InternalServerError", message: err.message });
  }
}

module.exports = { getSoal, jawabSoal, getRingkasan };