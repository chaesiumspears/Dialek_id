import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  HiAtSymbol,
  HiMail,
  HiLockClosed,
  HiUser,
  HiClock,
  HiX,
} from "react-icons/hi";
import FormInput from "../components/auth/FormInput";
import SocialButtons from "../components/auth/SocialButtons";
import {
  loginManual,
  registerManual,
  authWithSocial,
  linkGoogleToEmailAccount,
  resetPassword,
} from "../service/auth";

import jawaImg from "../assets/jawa.webp";
import batakImg from "../assets/batak.webp";

export default function AuthPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isAuthSuccess, setIsAuthSuccess] = useState(false);
  const [showComingSoonModal, setShowComingSoonModal] = useState(false);
  const [pendingGoogleLink, setPendingGoogleLink] = useState(null);
  const [linkPassword, setLinkPassword] = useState("");
  const [linkErrorMessage, setLinkErrorMessage] = useState("");
  const isSocialPending = useRef(false);

  const [formData, setFormData] = useState({
    nama: "",
    username: "",
    identifier: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const location = useLocation();
  const navigate = useNavigate();

  const isRegister = location.pathname.includes("register");

  useEffect(() => {
    setErrorMessage("");
    setSuccessMessage("");
    setPendingGoogleLink(null);
    setLinkPassword("");
    setLinkErrorMessage("");
    setFormData({
      nama: "",
      username: "",
      identifier: "",
      email: "",
      password: "",
      confirmPassword: "",
    });
  }, [location.pathname]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const nextValue =
      name === "username" || name === "identifier"
        ? value.replace(/\s+/g, "")
        : value;
    setFormData((prev) => ({ ...prev, [name]: nextValue }));
    setSuccessMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || isSocialPending.current) return;
    setErrorMessage("");
    setSuccessMessage("");

    if (isRegister) {
      const usernameBersih = formData.username.trim().toLowerCase();

      if (
        !formData.nama.trim() ||
        !usernameBersih ||
        !formData.email.trim() ||
        !formData.password
      ) {
        setErrorMessage("Semua kolom wajib diisi.");
        return;
      }
      if (!/^[a-z0-9._]{3,20}$/.test(usernameBersih)) {
        setErrorMessage(
          "Username harus 3–20 karakter (huruf kecil, angka, titik, atau garis bawah)."
        );
        return;
      }
      if (formData.password.length < 6) {
        setErrorMessage("Kata sandi minimal 6 karakter.");
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setErrorMessage("Konfirmasi kata sandi tidak cocok.");
        return;
      }
    } else if (!formData.identifier.trim() || !formData.password) {
      setErrorMessage("E-mail atau username dan kata sandi wajib diisi.");
      return;
    }

    setIsSubmitting(true);
    const identifierBersih = formData.identifier.trim();
    const isEmailInput = identifierBersih.includes("@");

    const result = isRegister
      ? await registerManual({
          nama: formData.nama.trim(),
          username: formData.username.trim().toLowerCase(),
          email: formData.email.trim(),
          password: formData.password,
        })
      : await loginManual({
          identifier: identifierBersih,
          email: isEmailInput ? identifierBersih : "",
          username: isEmailInput ? "" : identifierBersih.toLowerCase(),
          password: formData.password,
        });
    setIsSubmitting(false);

    if (result.success) {
      setIsAuthSuccess(true);
    } else {
      setErrorMessage(result.message);
    }
  };

  const handleSocialAuth = async (providerKey) => {
    if (isSubmitting || isSocialPending.current) return;
    isSocialPending.current = true;
    setErrorMessage("");
    setSuccessMessage("");

    const result = await authWithSocial(providerKey);
    isSocialPending.current = false;

    if (result.success) {
      setIsAuthSuccess(true);
    } else if (result.needsAccountLink) {
      setPendingGoogleLink({
        email: result.email,
        googleCredential: result.googleCredential,
      });
      setLinkPassword("");
      setLinkErrorMessage("");
    } else {
      setErrorMessage(result.message);
    }
  };

  const handleResetPassword = async () => {
    if (isSubmitting || isSocialPending.current) return;
    setErrorMessage("");
    setSuccessMessage("");
    setIsSubmitting(true);
    const result = await resetPassword(formData.identifier);
    setIsSubmitting(false);

    if (result.success) setSuccessMessage(result.message);
    else setErrorMessage(result.message);
  };

  const handleGoogleLink = async (e) => {
    e.preventDefault();
    if (!pendingGoogleLink || isSubmitting) return;
    setLinkErrorMessage("");
    setIsSubmitting(true);
    const result = await linkGoogleToEmailAccount({
      email: pendingGoogleLink.email,
      password: linkPassword,
      googleCredential: pendingGoogleLink.googleCredential,
    });
    setIsSubmitting(false);

    if (result.success) {
      setPendingGoogleLink(null);
      setIsAuthSuccess(true);
    } else {
      setLinkErrorMessage(result.message);
    }
  };

  return (
    <div className="bg-custom-radial font-inter flex flex-col min-h-screen">
      <nav className="flex items-center justify-between w-full px-6 py-8 md:p-12">
        <Link
          to="/"
          className="logo font-irish m-0 text-2xl hover:opacity-80 transition"
        >
          dialek.id
        </Link>
      </nav>

      <section className="main flex flex-col mx-auto w-11/12 sm:w-4/5 flex-grow justify-center pb-10">
        <div className="flex items-center justify-center px-2 sm:px-4">
          {isAuthSuccess ? (
            /* Tampilan Pilih Bahasa Setelah Masuk / Daftar Berhasil */
            <div className="bg-shadow p-6 sm:p-8 w-full max-w-lg text-center">
              <h2 className="text-2xl sm:text-3xl font-bold text-gradient mb-2 font-poppins">
                Pilih Bahasa Yang Ingin Dipelajari
              </h2>
              <p className="text-sm sm:text-base text-gray-700 mb-6">
                Pilih bahasa daerah yang ingin kamu pelajari hari ini.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Opsi Bahasa Batak Toba */}
                <button
                  type="button"
                  onClick={() => navigate("/dashboard-batak", { replace: true })}
                  className="group bg-white/70 border border-gray-200 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-custom1 hover:-translate-y-0.5 transition-all duration-200 flex flex-col items-center cursor-pointer focus:outline-none"
                >
                  <img
                    src={batakImg}
                    alt="Bahasa Batak Toba"
                    className="h-20 w-20 rounded-full object-cover mb-3 shadow-xs group-hover:scale-105 transition-transform duration-200"
                  />
                  <span className="text-base font-poppins font-bold text-gray-900 group-hover:text-custom1 transition">
                    Batak Toba
                  </span>
                  <span className="mt-1.5 px-3 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-800">
                    Mulai Belajar
                  </span>
                </button>

                {/* Opsi Bahasa Jawa */}
                <button
                  type="button"
                  onClick={() => setShowComingSoonModal(true)}
                  className="group bg-white/70 border border-gray-200 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-amber-400 hover:-translate-y-0.5 transition-all duration-200 flex flex-col items-center cursor-pointer focus:outline-none"
                >
                  <img
                    src={jawaImg}
                    alt="Bahasa Jawa"
                    className="h-20 w-20 rounded-full object-cover mb-3 shadow-xs group-hover:scale-105 transition-transform duration-200"
                  />
                  <span className="text-base font-poppins font-bold text-gray-900 group-hover:text-custom1 transition">
                    Jawa
                  </span>
                  <span className="mt-1.5 px-3 py-0.5 text-xs font-medium rounded-full bg-amber-100 text-amber-800">
                    Segera Hadir
                  </span>
                </button>
              </div>
            </div>
          ) : (
            /* Form Masuk / Daftar */
            <div className="bg-shadow p-6 sm:p-8 w-full max-w-md">
              <h2 className="text-4xl font-bold text-center text-gradient mb-6 w-full font-poppins">
                {isRegister ? "Daftar" : "Masuk"}
              </h2>

              {errorMessage && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-lg bg-red-100 border border-red-400 text-red-700 text-sm text-center"
                >
                  {errorMessage}
                </div>
              )}
              {successMessage && (
                <div
                  role="status"
                  className="mb-4 p-3 rounded-lg bg-green-100 border border-green-400 text-green-800 text-sm text-center"
                >
                  {successMessage}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                {isRegister ? (
                  <>
                    <FormInput
                      label="Nama Lengkap"
                      id="nama"
                      name="nama"
                      type="text"
                      value={formData.nama}
                      onChange={handleChange}
                      icon={HiUser}
                      disabled={isSubmitting}
                    />

                    <FormInput
                      label="Username"
                      id="username"
                      name="username"
                      type="text"
                      value={formData.username}
                      onChange={handleChange}
                      icon={HiAtSymbol}
                      disabled={isSubmitting}
                    />

                    <FormInput
                      label="E-mail"
                      id="email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      icon={HiMail}
                      disabled={isSubmitting}
                    />
                  </>
                ) : (
                  <FormInput
                    label="E-mail atau Username"
                    id="identifier"
                    name="identifier"
                    type="text"
                    value={formData.identifier}
                    onChange={handleChange}
                    icon={HiUser}
                    disabled={isSubmitting}
                  />
                )}

                <FormInput
                  label="Kata Sandi"
                  id="password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleChange}
                  icon={HiLockClosed}
                  disabled={isSubmitting}
                />

                {!isRegister && (
                  <div className="text-right -mt-2 mb-3">
                    <button
                      type="button"
                      onClick={handleResetPassword}
                      disabled={isSubmitting}
                      className="text-sm text-custom1 font-semibold hover:underline disabled:opacity-50"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                )}

                {isRegister && (
                  <FormInput
                    label="Konfirmasi Kata Sandi"
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    icon={HiLockClosed}
                    disabled={isSubmitting}
                  />
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-2 py-2.5 px-4 bg-custom1 text-white font-semibold rounded-full hover:opacity-90 transition duration-300 disabled:opacity-50"
                >
                  {isSubmitting ? "Memproses..." : isRegister ? "Daftar" : "Masuk"}
                </button>
              </form>

              <div className="my-5 flex items-center">
                <hr className="flex-grow border-t border-black" />
                <span className="mx-4 text-black text-sm">atau</span>
                <hr className="flex-grow border-t border-black" />
              </div>

              <SocialButtons
                isRegister={isRegister}
                disabled={isSubmitting}
                onSocialAuth={handleSocialAuth}
              />

              <div className="text-center mt-5">
                {isRegister ? (
                  <p className="text-black text-sm">
                    Sudah Punya Akun?{" "}
                    <Link
                      to="/auth/login"
                      className="text-custom1 font-bold hover:underline"
                    >
                      Masuk
                    </Link>
                  </p>
                ) : (
                  <p className="text-black text-sm">
                    Belum Punya Akun?{" "}
                    <Link
                      to="/auth/register"
                      className="text-custom1 font-bold hover:underline"
                    >
                      Daftar
                    </Link>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Pop-up Modal Coming Soon untuk Bahasa Jawa */}
      {showComingSoonModal && (
        <div
          onClick={() => setShowComingSoonModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 sm:p-7 text-center"
          >
            <button
              type="button"
              onClick={() => setShowComingSoonModal(false)}
              aria-label="Tutup pop-up"
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 transition"
            >
              <HiX className="w-5 h-5" />
            </button>

            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <HiClock className="h-8 w-8" />
            </div>

            <h3 className="text-xl font-poppins font-bold text-gray-900 mb-2">
              Segera Hadir!
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed mb-6">
              Modul pembelajaran <strong>Bahasa Jawa</strong> sedang dalam tahap
              pengembangan.
            </p>

            <button
              type="button"
              onClick={() => setShowComingSoonModal(false)}
              className="w-full py-2.5 px-4 bg-custom1 text-white font-poppins font-semibold text-sm rounded-full hover:opacity-90 transition"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}

      {pendingGoogleLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hubungkan-google-title"
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 sm:p-7"
          >
            <h3
              id="hubungkan-google-title"
              className="text-xl font-poppins font-bold text-gray-900 mb-2"
            >
              Hubungkan akun Google
            </h3>
            <p className="text-sm text-gray-600 mb-5">
              <span className="font-semibold">{pendingGoogleLink.email}</span>{" "}
              sudah terdaftar. Masukkan kata sandi akun e-mail untuk
              menghubungkan metode login Google ke akun yang sama.
            </p>

            <form onSubmit={handleGoogleLink}>
              <label
                htmlFor="google-link-password"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Kata sandi akun e-mail
              </label>
              <input
                id="google-link-password"
                type="password"
                autoComplete="current-password"
                value={linkPassword}
                onChange={(e) => setLinkPassword(e.target.value)}
                disabled={isSubmitting}
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-custom1 disabled:opacity-60"
              />
              {linkErrorMessage && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  {linkErrorMessage}
                </p>
              )}
              <button
                type="submit"
                disabled={isSubmitting || !linkPassword}
                className="w-full mt-5 py-2.5 px-4 bg-custom1 text-white font-semibold rounded-full hover:opacity-90 disabled:opacity-50"
              >
                {isSubmitting ? "Memproses..." : "Hubungkan akun Google"}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setPendingGoogleLink(null);
                  setLinkPassword("");
                  setLinkErrorMessage("");
                }}
                className="w-full mt-2 py-2.5 px-4 text-gray-700 font-semibold rounded-full hover:bg-gray-100 disabled:opacity-50"
              >
                Batalkan
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}