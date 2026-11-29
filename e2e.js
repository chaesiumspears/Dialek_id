const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createRequire } = require("node:module");
const { chromium } = require("playwright");

const ROOT = __dirname;
const FRONTEND = path.join(ROOT, "frontend");
const FRONTEND_REQUIRE = createRequire(path.join(FRONTEND, "package.json"));
const { build, loadConfigFromFile, preview } = FRONTEND_REQUIRE("vite");
const API_PREFIX = "/__e2e_api__";
const PESAN_FALLBACK =
  "Maaf, Chatbot sedang tidak dapat merespons. Silakan coba beberapa saat lagi.";
const TOKEN_UJI = "e2e-local-token";
const SCREENSHOT_DIR = path.join(ROOT, "test-results", "ui-e2e");

let pemeriksaan = 0;

function lulus(deskripsi) {
  pemeriksaan += 1;
  console.log(`LULUS ${pemeriksaan}: ${deskripsi}`);
}

function tutupServer(server) {
  return new Promise((resolve, reject) => {
    server.httpServer.close((error) => (error ? reject(error) : resolve()));
  });
}

function buatDataUjiApi() {
  const akun = {
    uid: "e2e-local-user",
    username: "desi",
    nama: "Desi",
    email: "e2e@example.test",
    provider: "email",
    levelBudaya: "Pemula",
    expPoin: 40,
  };
  const topikList = [];
  const balasanTopik = new Map();
  const literasiSelesai = new Set();
  const apiCalls = [];
  const apiTidakDikenal = [];
  let sesiPermainan = null;

  const materiList = [
    {
      materiId: "materi-01",
      judul: "Kata Ganti Subjek",
      kategori: "Tata Bahasa",
      urutan: 1,
      ratingRataRata: 0,
    },
  ];

  const detailMateri = {
    ...materiList[0],
    isi: "Ahu berarti aku atau saya dalam Bahasa Batak Toba.",
    jumlahRating: 0,
    ratingSaya: null,
    latihan: [
      {
        latihanId: "latihan-01",
        pertanyaan: "Apa arti kata ahu?",
        urutan: 1,
        opsi: ["Aku", "Kamu"],
      },
    ],
  };

  const kontenLiterasi = [
    {
      kontenId: "literasi-01",
      judul: "Marga dan Silsilah",
      kategori: "Kekerabatan",
      urutan: 1,
      gambarUrl: null,
      selesai: false,
    },
    {
      kontenId: "literasi-02",
      judul: "Hula-hula dan Boru",
      kategori: "Kekerabatan",
      urutan: 2,
      gambarUrl: null,
      selesai: false,
    },
  ];

  const isiLiterasi =
    "Marga menunjukkan hubungan kekerabatan dalam masyarakat Batak Toba.\n\n" +
    "Silsilah membantu seseorang memahami hubungan antarkeluarga.\n\n" +
    "Marga juga digunakan dalam berbagai kegiatan adat.";

  return {
    akun,
    apiCalls,
    apiTidakDikenal,
    async tangani(route) {
      const request = route.request();
      const url = new URL(request.url());
      const pathApi = url.pathname.slice(API_PREFIX.length);
      const method = request.method();
      let body = null;
      try {
        body = request.postDataJSON();
      } catch {
        body = null;
      }
      apiCalls.push({ method, path: pathApi, body, headers: request.headers() });

      const kirim = async (data, status = 200) =>
        route.fulfill({
          status,
          contentType: "application/json",
          body: JSON.stringify({ data }),
        });

      if (pathApi === "/api/akun" && method === "GET") {
        return kirim({ ...akun });
      }
      if (pathApi === "/api/akun" && method === "PUT") {
        Object.assign(akun, body || {});
        return kirim({ ...akun });
      }
      if (pathApi === "/api/dashboard" && method === "GET") {
        return kirim({
          levelBudaya: "Pemula",
          exp: {
            expPoin: 40,
            levelSaatIni: "Pemula",
            expLevelBerikutnya: 100,
            persenExp: 40,
          },
          kosakataMingguan: { jumlahKataMingguIni: 2, skorRataRata: 80 },
          progresLatihan: [],
          peringkatSambungKata: null,
        });
      }
      if (pathApi === "/api/materi" && method === "GET") {
        return kirim(materiList);
      }
      if (pathApi === "/api/materi/materi-01" && method === "GET") {
        return kirim(detailMateri);
      }
      if (
        pathApi === "/api/materi/materi-01/latihan/jawaban" &&
        method === "POST"
      ) {
        return kirim({
          materiId: "materi-01",
          jumlahSoal: 1,
          jumlahBenar: 1,
          skor: 100,
          tersimpan: true,
          peringatan: null,
          hasil: [
            {
              latihanId: "latihan-01",
              pertanyaan: "Apa arti kata ahu?",
              jawaban: "Aku",
              benar: true,
              kunciJawaban: "Aku",
              pembahasan: "Ahu berarti aku atau saya.",
            },
          ],
        });
      }
      if (pathApi === "/api/materi/materi-01/rating" && method === "POST") {
        return kirim({
          materiId: "materi-01",
          nilai: body?.nilai || 5,
          ratingRataRata: body?.nilai || 5,
          jumlahRating: 1,
        });
      }
      if (pathApi === "/api/susun-kosakata/soal" && method === "GET") {
        return kirim({
          kosakataId: "ahu",
          kataIndonesia: "saya",
          kategori: "kata ganti",
          jumlahHuruf: 3,
          hurufAcak: ["a", "h", "u"],
        });
      }
      if (pathApi === "/api/susun-kosakata/jawab" && method === "POST") {
        return kirim({
          kosakataId: "ahu",
          skor: 100,
          benar: true,
          ambangBatas: 85,
          kataBenar: "ahu",
          tersimpan: true,
        });
      }
      if (pathApi === "/api/susun-kosakata/ringkasan" && method === "GET") {
        return kirim({
          jumlahJawaban: 1,
          jumlahBenar: 1,
          skorRataRata: 100,
          skorTertinggi: 100,
          ambangBatas: 85,
        });
      }
      if (pathApi === "/api/leaderboard" && method === "GET") {
        return kirim({
          periode: "harian",
          tanggal: "2026-11-29",
          peringkat: [
            { peringkat: 1, uid: akun.uid, nama: akun.nama, skorTertinggi: 10 },
          ],
          saya: { peringkat: 1, uid: akun.uid, nama: akun.nama, skorTertinggi: 10 },
          distribusi: [
            { label: "1-49", batasBawah: 1, batasAtas: 49, jumlah: 1 },
            { label: "50-99", batasBawah: 50, batasAtas: 99, jumlah: 0 },
            { label: "100-149", batasBawah: 100, batasAtas: 149, jumlah: 0 },
            { label: "150-199", batasBawah: 150, batasAtas: 199, jumlah: 0 },
            { label: "200+", batasBawah: 200, batasAtas: null, jumlah: 0 },
          ],
        });
      }
      if (pathApi === "/api/permainan/mulai" && method === "POST") {
        sesiPermainan = {
          sesiId: "sesi-e2e",
          status: "berjalan",
          skor: 0,
          skorSistem: 0,
          durasiDetik: 60,
          jumlahKata: 1,
          kataTerpakai: ["horas"],
          kataTerakhir: "horas",
          hurufBerikutnya: "s",
          alasanSelesai: null,
          waktuMulai: new Date().toISOString(),
          waktuSelesai: null,
          kataAwal: "horas",
        };
        return kirim({ ...sesiPermainan }, 201);
      }
      if (pathApi === "/api/permainan/sesi-e2e/jawaban" && method === "POST") {
        sesiPermainan = {
          ...sesiPermainan,
          skor: 10,
          jumlahKata: 3,
          kataTerpakai: ["horas", "sada", "aek"],
          kataTerakhir: "aek",
          hurufBerikutnya: "k",
        };
        return kirim({
          valid: true,
          alasan: null,
          kataSistem: "aek",
          rekorBaru: false,
          sesi: { ...sesiPermainan },
        });
      }
      if (pathApi === "/api/permainan/sesi-e2e/akhiri" && method === "POST") {
        sesiPermainan = {
          ...sesiPermainan,
          status: "selesai",
          alasanSelesai: "dihentikan_pemain",
          waktuSelesai: new Date().toISOString(),
        };
        return kirim({ rekorBaru: true, sesi: { ...sesiPermainan } });
      }
      if (pathApi === "/api/literasi-budaya" && method === "GET") {
        return kirim(
          kontenLiterasi.map((konten) => ({
            ...konten,
            selesai: literasiSelesai.has(konten.kontenId),
          }))
        );
      }
      if (pathApi === "/api/literasi-budaya/literasi-01" && method === "GET") {
        return kirim({
          ...kontenLiterasi[0],
          isi: isiLiterasi,
          sumber: "Sumber uji lokal",
        });
      }
      if (
        pathApi === "/api/literasi-budaya/literasi-01/selesai" &&
        method === "POST"
      ) {
        const baru = !literasiSelesai.has("literasi-01");
        literasiSelesai.add("literasi-01");
        return kirim({
          kontenId: "literasi-01",
          baru,
          jumlahSelesai: literasiSelesai.size,
          levelBudaya: "Pemula",
        });
      }
      if (pathApi === "/api/forum" && method === "GET") {
        return kirim({ topik: [...topikList], nextCursor: null });
      }
      if (pathApi === "/api/forum" && method === "POST") {
        const topik = {
          topikId: "topik-e2e",
          uid: akun.uid,
          judul: body?.judul || "",
          isi: body?.isi || "",
          waktu: new Date().toISOString(),
          penulis: { uid: akun.uid, username: akun.username, nama: akun.nama },
          jumlahBalasan: 0,
        };
        topikList.unshift(topik);
        balasanTopik.set(topik.topikId, []);
        return kirim(topik, 201);
      }
      if (pathApi === "/api/forum/topik-e2e" && method === "GET") {
        const topik = topikList.find((item) => item.topikId === "topik-e2e");
        if (topik) {
          return kirim({
            ...topik,
            balasan: [...(balasanTopik.get("topik-e2e") || [])],
          });
        }
      }
      if (
        pathApi === "/api/forum/topik-e2e/balasan" &&
        method === "POST"
      ) {
        const balasan = {
          balasanId: "balasan-e2e",
          uid: akun.uid,
          isi: body?.isi || "",
          waktu: new Date().toISOString(),
          penulis: { uid: akun.uid, username: akun.username, nama: akun.nama },
        };
        const daftar = balasanTopik.get("topik-e2e") || [];
        daftar.push(balasan);
        balasanTopik.set("topik-e2e", daftar);
        return kirim(balasan, 201);
      }
      if (pathApi === "/api/chatbot" && method === "POST") {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return kirim({
          pesanId: "pesan-e2e",
          pertanyaan: body?.pesan || "",
          jawaban: PESAN_FALLBACK,
          sumber: "fallback",
          tersimpan: true,
          waktu: new Date().toISOString(),
        });
      }

      apiTidakDikenal.push(`${method} ${pathApi}`);
      return route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ message: `Mock API tidak ditemukan: ${method} ${pathApi}` }),
      });
    },
  };
}

async function main() {
  const direktoriBuild = fs.mkdtempSync(
    path.join(os.tmpdir(), "dialek-id-ui-e2e-")
  );
  const apiUrlSebelumnya = process.env.VITE_API_URL;
  const direktoriKerjaSebelumnya = process.cwd();
  let serverPratinjau;
  let browser;

  process.env.VITE_API_URL = API_PREFIX;
  process.chdir(FRONTEND);

  try {
    const configPath = path.join(FRONTEND, "vite.config.js");
    const loaded = await loadConfigFromFile(
      { command: "build", mode: "e2e" },
      configPath,
      FRONTEND
    );
    assert.ok(loaded, "Konfigurasi Vite frontend harus dapat dimuat.");

    const aliases = loaded.config.resolve?.alias || [];
    const aliasList = Array.isArray(aliases)
      ? aliases
      : Object.entries(aliases).map(([find, replacement]) => ({
          find,
          replacement,
        }));
    const config = {
      ...loaded.config,
      configFile: false,
      root: FRONTEND,
      mode: "e2e",
      resolve: {
        ...loaded.config.resolve,
        alias: [
          ...aliasList,
          {
            find: /^(?:\.\/firebase|(?:\.\.\/)+service\/firebase)(?:\.js)?$/,
            replacement: path
              .join(ROOT, "tests", "fixtures", "firebase.mock.js")
              .replace(/\\/g, "/"),
          },
          {
            find: "firebase/auth",
            replacement: path
              .join(ROOT, "tests", "fixtures", "firebase-auth.mock.js")
              .replace(/\\/g, "/"),
          },
        ],
      },
      build: {
        ...loaded.config.build,
        outDir: direktoriBuild,
        emptyOutDir: true,
      },
    };

    await build(config);
    serverPratinjau = await preview({
      ...config,
      preview: { host: "127.0.0.1", port: 0, strictPort: true },
    });
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    const alamat = serverPratinjau.httpServer.address();
    assert.ok(alamat && typeof alamat === "object", "Server preview harus aktif.");
    const baseUrl = `http://127.0.0.1:${alamat.port}`;

    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.setDefaultTimeout(15000);
    const apiMock = buatDataUjiApi();
    const halamanDikunjungi = new Set();
    await page.route(`**${API_PREFIX}/**`, (route) => apiMock.tangani(route));

    const cekHalaman = (pathHalaman) => {
      const pathAktual = new URL(page.url()).pathname;
      assert.equal(pathAktual, pathHalaman, `Rute yang dibuka: ${pathAktual}`);
      halamanDikunjungi.add(pathHalaman);
    };
    const tangkapLayar = async (nama) =>
      page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${nama}.png`),
        fullPage: true,
      });
    const bukaMenu = async (label) => {
      await page.locator("nav").getByRole("button", { name: "dialek.id" }).click();
      await page.locator("aside").getByRole("link", { name: label, exact: true }).click();
    };
    const kembaliKeDashboard = async () => {
      await bukaMenu("Dasbor");
      await page.getByRole("heading", { name: "Bahasa Batak Toba" }).waitFor();
      cekHalaman("/dashboard-batak");
    };

    await page.goto(`${baseUrl}/`);
    await page.getByRole("link", { name: "Daftar", exact: true }).waitFor();
    cekHalaman("/");
    await tangkapLayar("landing");
    lulus("Landing page terbuka dan menyediakan navigasi masuk serta daftar.");

    await page.getByRole("link", { name: "Daftar", exact: true }).click();
    await page.getByRole("heading", { name: "Daftar" }).waitFor();
    await page.getByLabel("Username").waitFor();
    cekHalaman("/auth/register");
    await tangkapLayar("auth-daftar");
    lulus("Halaman pendaftaran menampilkan kolom Username.");

    await page.getByRole("link", { name: "Masuk", exact: true }).click();
    await page.getByRole("heading", { name: "Masuk" }).waitFor();
    cekHalaman("/auth/login");
    await tangkapLayar("auth-masuk");
    await page.getByRole("button", { name: "Lupa kata sandi?" }).click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Masukkan alamat e-mail yang valid" })
      .waitFor();
    const resetSebelumEmail = await page.evaluate(() =>
      window.__firebaseMockCalls.filter(
        (call) => call.method === "sendPasswordResetEmail"
      )
    );
    assert.equal(resetSebelumEmail.length, 0);
    lulus("Lupa kata sandi menolak kolom e-mail yang kosong.");

    await page.getByLabel("E-mail atau Username").fill("reset@example.test");
    await page.getByRole("button", { name: "Lupa kata sandi?" }).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Jika e-mail terdaftar" })
      .waitFor();
    const resetTerkirim = await page.evaluate(() =>
      window.__firebaseMockCalls.filter(
        (call) => call.method === "sendPasswordResetEmail"
      )
    );
    assert.deepEqual(resetTerkirim, [
      { method: "sendPasswordResetEmail", email: "reset@example.test" },
    ]);
    lulus("Reset kata sandi memanggil Firebase dan menampilkan pesan generik.");

    await page.getByLabel("E-mail atau Username").fill("e2e@example.test");
    await page.getByLabel("Kata Sandi").fill("kata-sandi-uji");
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await page
      .getByRole("heading", { name: "Pilih Bahasa Yang Ingin Dipelajari" })
      .waitFor();
    await page.getByRole("button", { name: /Batak Toba/ }).click();
    await page.getByRole("heading", { name: "Bahasa Batak Toba" }).waitFor();
    cekHalaman("/dashboard-batak");
    await tangkapLayar("dashboard");
    lulus("Login e-mail membawa pengguna ke Dashboard Bahasa Batak Toba.");

    await page.goto(`${baseUrl}/auth/login`);
    await page.getByRole("heading", { name: "Masuk" }).waitFor();
    await page.getByRole("button", { name: "Masuk dengan akun Google" }).click();
    const dialogHubungkan = page.getByRole("dialog", {
      name: "Hubungkan akun Google",
    });
    await dialogHubungkan.waitFor();
    assert.ok((await dialogHubungkan.innerText()).includes("e2e@example.test"));
    await tangkapLayar("auth-hubungkan-google");
    lulus("Konflik akun Google meminta verifikasi akun e-mail yang sudah ada.");

    const inputKataSandiLink = dialogHubungkan.getByLabel(
      "Kata sandi akun e-mail"
    );
    await inputKataSandiLink.fill("kata-sandi-salah");
    await dialogHubungkan
      .getByRole("button", { name: "Hubungkan akun Google" })
      .click();
    await dialogHubungkan
      .getByRole("alert")
      .filter({ hasText: "Kata sandi akun e-mail tidak cocok." })
      .waitFor();
    const linkSebelumVerifikasi = await page.evaluate(() =>
      window.__firebaseMockCalls.filter(
        (call) => call.method === "linkWithCredential"
      )
    );
    assert.equal(linkSebelumVerifikasi.length, 0);
    lulus("Kata sandi yang salah tidak menghubungkan akun Google.");

    await inputKataSandiLink.fill("kata-sandi-uji");
    await dialogHubungkan
      .getByRole("button", { name: "Hubungkan akun Google" })
      .click();
    await page
      .getByRole("heading", { name: "Pilih Bahasa Yang Ingin Dipelajari" })
      .waitFor();
    const linkSelesai = await page.evaluate(() =>
      window.__firebaseMockCalls.filter(
        (call) => call.method === "linkWithCredential"
      )
    );
    assert.deepEqual(linkSelesai, [
      {
        method: "linkWithCredential",
        uid: "e2e-chatbot-user",
        providerId: "google.com",
      },
    ]);
    await page.getByRole("button", { name: /Batak Toba/ }).click();
    await page.getByRole("heading", { name: "Bahasa Batak Toba" }).waitFor();
    cekHalaman("/dashboard-batak");
    lulus("Verifikasi yang benar menautkan Google pada UID akun yang sama.");

    await bukaMenu("Materi");
    await page.getByRole("heading", { name: "Materi" }).waitFor();
    cekHalaman("/pilih-materi");
    await tangkapLayar("pilih-materi");
    await page.getByRole("button", { name: "Mulai", exact: true }).click();
    await page.getByRole("heading", { name: "Kata Ganti Subjek" }).waitFor();
    cekHalaman("/materi/Tata%20Bahasa");
    await tangkapLayar("materi-detail");
    await page.getByRole("button", { name: "Selanjutnya" }).click();
    await page.getByRole("heading", { name: "Latihan Soal" }).waitFor();
    await page.getByRole("button", { name: "Aku", exact: true }).click();
    await page.getByRole("button", { name: "Periksa Jawaban" }).click();
    await page.getByRole("heading", { name: "Hasil Latihan" }).waitFor();
    await tangkapLayar("materi-hasil-latihan");
    await page.getByRole("button", { name: "Selesai", exact: true }).click();
    await page.getByRole("button", { name: "Beri 5 bintang" }).click();
    await page.getByPlaceholder("Tuliskan komentar").fill("Materi mudah dipahami.");
    await page.getByRole("button", { name: "Kirim", exact: true }).click();
    await page.getByRole("heading", { name: "Materi" }).waitFor();
    assert.ok(
      apiMock.apiCalls.some(
        (call) =>
          call.method === "POST" &&
          call.path === "/api/materi/materi-01/rating"
      )
    );
    lulus("Materi, latihan, hasil, dan pengiriman rating berhasil diuji.");

    await kembaliKeDashboard();
    await bukaMenu("Forum Diskusi");
    await page.getByLabel("Tulis pertanyaanmu:").waitFor();
    cekHalaman("/forum-diskusi");
    await tangkapLayar("forum-daftar");
    const pertanyaan = "Bagaimana mengucapkan terima kasih?";
    await page.getByLabel("Tulis pertanyaanmu:").fill(pertanyaan);
    await page.getByRole("button", { name: "Tanya" }).click();
    await page.getByText(pertanyaan, { exact: true }).waitFor();
    await page.getByRole("button", { name: "Jawab", exact: true }).click();
    await page.getByText(pertanyaan, { exact: true }).waitFor();
    cekHalaman("/forum-diskusi/jawab");
    await tangkapLayar("forum-jawab");
    const isiBalasan = "Mauliate artinya terima kasih.";
    await page.getByPlaceholder("Tulis jawabanmu di sini...").fill(isiBalasan);
    await page.getByRole("button", { name: "Kirim jawaban" }).click();
    await page.getByText(isiBalasan, { exact: true }).waitFor();
    lulus("Forum dapat membuat topik, membuka detail, dan mengirim balasan.");

    await kembaliKeDashboard();
    await bukaMenu("Permainan");
    await page.getByRole("button", { name: "Mulai", exact: true }).waitFor();
    cekHalaman("/permainan");
    await tangkapLayar("permainan-awal");
    await page.getByRole("button", { name: "Instruksi permainan" }).first().click();
    await page.getByText("Instruksi Permainan", { exact: true }).waitFor();
    await page.getByRole("button", { name: "OK", exact: true }).click();
    await page.getByRole("button", { name: "Mulai", exact: true }).click();
    await page.getByRole("textbox", { name: "Kata sambungan" }).waitFor();
    await page.getByRole("textbox", { name: "Kata sambungan" }).fill("sada");
    await page.getByRole("textbox", { name: "Kata sambungan" }).press("Enter");
    await page.getByTestId("skor").getByText("10").waitFor();
    await page.getByRole("button", { name: "Akhiri permainan" }).click();
    await page.getByRole("heading", { name: "Permainan Selesai" }).waitFor();
    await tangkapLayar("permainan-selesai");
    assert.ok(
      apiMock.apiCalls.some(
        (call) =>
          call.method === "GET" && call.path === "/api/leaderboard"
      )
    );
    lulus("Sambung Kata berjalan, mencatat skor, mengakhiri sesi, dan memuat peringkat.");

    await kembaliKeDashboard();
    await bukaMenu("Literasi Budaya");
    await page.getByText("Marga dan Silsilah", { exact: true }).waitFor();
    cekHalaman("/literasi-budaya");
    await tangkapLayar("literasi-peta");
    await page.getByRole("button", { name: /Level 1: Marga dan Silsilah/ }).click();
    await page.getByTestId("judul-level").waitFor();
    await tangkapLayar("literasi-baca");
    await page.getByTestId("tombol-lanjut").click();
    await page.getByText("2 / 2", { exact: true }).waitFor();
    await page.getByTestId("tombol-selesai").click();
    await page.getByText(/Level selesai!/).waitFor();
    await tangkapLayar("literasi-selesai");
    lulus("Peta literasi, halaman bacaan, navigasi halaman, dan penyelesaian level berjalan.");

    await kembaliKeDashboard();
    await bukaMenu("Kosakata");
    await page.getByTestId("tombol-mulai").waitFor();
    cekHalaman("/latihan-kosakata");
    await tangkapLayar("susun-kosakata-awal");
    await page.getByTestId("tombol-mulai").click();
    await page.getByTestId("kata-indonesia").waitFor();
    for (let indeks = 0; indeks < 3; indeks += 1) {
      await page.getByTestId("abjad").nth(indeks).click();
    }
    await page.getByRole("button", { name: "Periksa" }).click();
    await page.getByTestId("umpan-balik").filter({ hasText: "Benar!" }).waitFor();
    await page.getByTestId("tombol-rangkuman-atas").click();
    await page.getByText("Rangkuman Latihan").waitFor();
    await tangkapLayar("susun-kosakata-rangkuman");
    lulus("Susun Kosakata dapat dimulai, dijawab, dinilai, dan menampilkan rangkuman.");

    await kembaliKeDashboard();
    await page.getByRole("button", { name: "Desi", exact: true }).click();
    await page.getByTestId("nama").waitFor();
    cekHalaman("/profil");
    await tangkapLayar("profil");
    await page.getByRole("link", { name: "Pengaturan akun" }).click();
    await page.getByLabel("Username").waitFor();
    cekHalaman("/profil/pengaturan");
    await page.getByLabel("Username").fill("desi_e2e");
    await page.getByTestId("tombol-simpan").click();
    await page.getByTestId("pesan-sukses").waitFor();
    await tangkapLayar("pengaturan-akun");
    await page.getByRole("button", { name: "Kembali ke profil" }).click();
    await page.getByTestId("username").filter({ hasText: "desi_e2e" }).waitFor();
    lulus("Profil dan Pengaturan akun tampil serta perubahan username tersimpan.");

    await page.getByRole("link", { name: "dialek.id" }).click();
    await page.getByRole("heading", { name: "Bahasa Batak Toba" }).waitFor();
    await page.getByRole("button", { name: "Buka Chatbot" }).click();
    await page.getByRole("heading", { name: "Chatbot" }).waitFor();
    cekHalaman("/chatbot");
    assert.match(await page.getByTestId("bubble-bot").first().innerText(), /^Horas!/);
    assert.equal(await page.getByTestId("username").innerText(), "Desi");
    await tangkapLayar("chatbot-awal");
    const inputChat = page.getByRole("textbox", { name: "Pesan untuk chatbot" });
    const tombolKirimChat = page.getByRole("button", { name: "Kirim" });
    assert.equal(await tombolKirimChat.isDisabled(), true);
    await inputChat.fill("  Apa arti kata Horas?  ");
    await tombolKirimChat.click();
    await page.getByTestId("indikator-mengetik").waitFor();
    assert.equal(await inputChat.isDisabled(), true);
    await page
      .getByTestId("bubble-bot")
      .filter({ hasText: PESAN_FALLBACK })
      .waitFor();
    const permintaanChatbot = apiMock.apiCalls.find(
      (call) => call.method === "POST" && call.path === "/api/chatbot"
    );
    assert.ok(permintaanChatbot);
    assert.equal(permintaanChatbot.body.pesan, "Apa arti kata Horas?");
    assert.equal(
      permintaanChatbot.headers.authorization,
      `Bearer ${TOKEN_UJI}`
    );
    assert.equal(await inputChat.isEnabled(), true);
    assert.equal(
      await page.getByTestId("bubble-user").last().innerText(),
      "Apa arti kata Horas?"
    );
    await page.getByRole("button", { name: "Hapus riwayat percakapan" }).click();
    assert.equal(await page.getByTestId("bubble-user").count(), 0);
    assert.equal(await page.getByTestId("bubble-bot").count(), 1);
    await page.setViewportSize({ width: 390, height: 844 });
    const ukuran = await page.evaluate(() => ({
      lebarDokumen: document.documentElement.scrollWidth,
      lebarLayar: document.documentElement.clientWidth,
    }));
    assert.ok(
      ukuran.lebarDokumen <= ukuran.lebarLayar,
      `Tampilan 390 piksel melebar secara horizontal: ${JSON.stringify(ukuran)}`
    );
    await tangkapLayar("chatbot-mobile-390");
    lulus("Chatbot, reset percakapan, fallback API, dan tampilan ponsel berhasil diuji.");

    const semuaHalaman = [
      "/",
      "/auth/register",
      "/auth/login",
      "/dashboard-batak",
      "/pilih-materi",
      "/materi/Tata%20Bahasa",
      "/forum-diskusi",
      "/forum-diskusi/jawab",
      "/permainan",
      "/literasi-budaya",
      "/latihan-kosakata",
      "/profil",
      "/profil/pengaturan",
      "/chatbot",
    ];
    assert.deepEqual(
      semuaHalaman.filter((halaman) => !halamanDikunjungi.has(halaman)),
      [],
      "Semua rute halaman aplikasi harus dikunjungi oleh E2E."
    );
    assert.deepEqual(
      apiMock.apiTidakDikenal,
      [],
      "Semua permintaan backend harus ditangani oleh mock lokal."
    );
    lulus("Seluruh rute halaman memiliki cakupan dan semua API backend dimock lokal.");

    console.log(`\n${pemeriksaan}/${pemeriksaan} pemeriksaan UI E2E lulus.`);
    console.log(`Tangkapan layar: ${SCREENSHOT_DIR}`);
  } finally {
    try {
      if (browser) await browser.close();
    } finally {
      try {
        if (serverPratinjau) await tutupServer(serverPratinjau);
      } finally {
        fs.rmSync(direktoriBuild, { recursive: true, force: true });
        if (apiUrlSebelumnya === undefined) delete process.env.VITE_API_URL;
        else process.env.VITE_API_URL = apiUrlSebelumnya;
        process.chdir(direktoriKerjaSebelumnya);
      }
    }
  }
}

main().catch((error) => {
  console.error("\nGAGAL:", error);
  process.exitCode = 1;
});
