import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Eye,
  EyeOff,
  Download,
  Lock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Mail,
} from 'lucide-react';
import { GoogleUser, LoginAccessMode } from '../types/auth';
import {
  fetchVerifierStatus,
  loginVerifier,
  normalizeEmail,
  setupFirstRunVerifier,
  VerifierStatusResponse,
} from '../utils/authUtils';

interface GoogleSignInScreenProps {
  onSignIn: (user: GoogleUser, authToken?: string) => void;
  initialMode?: LoginAccessMode;
  onCancel?: () => void;
}

export const GoogleSignInScreen: React.FC<GoogleSignInScreenProps> = ({
  onSignIn,
  initialMode = 'guest',
  onCancel,
}) => {
  const [selectedMode, setSelectedMode] = useState<LoginAccessMode>(initialMode);

  // Manual verifier login state (always empty by default — never auto-filled)
  const [verifierEmail, setVerifierEmail] = useState('');
  const [verifierPassword, setVerifierPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verifierName, setVerifierName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Guest mode optional state
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  // Server verifier configuration status
  const [verifierStatus, setVerifierStatus] = useState<VerifierStatusResponse | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (selectedMode !== 'full') return;

    let cancelled = false;
    setIsCheckingStatus(true);
    setAuthError(null);

    fetchVerifierStatus()
      .then((status) => {
        if (!cancelled) {
          setVerifierStatus(status);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setAuthError(
            err instanceof Error
              ? err.message
              : 'Gagal terhubung ke server autentikasi.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsCheckingStatus(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMode]);

  const handleSelectMode = (mode: LoginAccessMode) => {
    setSelectedMode(mode);
    setAuthError(null);
    if (mode === 'full') {
      setVerifierPassword('');
      setConfirmPassword('');
      setShowPassword(false);
    }
  };

  // Mode Tamu: Read-Only & Download Only
  const handleGuestSignIn = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAuthError(null);
    setIsLoading(true);

    setTimeout(() => {
      const cleanEmail = guestEmail.trim() || 'tamu@titusindo.com';
      const derivedName =
        guestName.trim() ||
        (guestEmail.trim()
          ? guestEmail
              .trim()
              .split('@')[0]
              .replace(/[._-]/g, ' ')
              .replace(/\b\w/g, (c) => c.toUpperCase())
          : 'Tamu (Read-Only)');

      const guestUser: GoogleUser = {
        id: `guest-user-${Date.now()}`,
        email: cleanEmail,
        name: derivedName,
        picture: '',
        domain: cleanEmail.split('@')[1] || 'titusindo.com',
        signedInAt: new Date().toISOString(),
        accessMode: 'guest',
        hasVerificationAccess: false,
        role: 'Mode Tamu (Read-Only & Unduh)',
      };
      onSignIn(guestUser);
      setIsLoading(false);
    }, 250);
  };

  // Mode Full Akses: First-run password claim when VERIFIER_PASSWORD is unset
  const handleFirstRunVerifierSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const trimmedEmail = normalizeEmail(verifierEmail);
    if (!trimmedEmail) {
      setAuthError('Masukkan email verifikator secara manual.');
      return;
    }
    if (verifierPassword.length < 8) {
      setAuthError('Password verifikator minimal 8 karakter.');
      return;
    }
    if (verifierPassword !== confirmPassword) {
      setAuthError('Konfirmasi password tidak cocok.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await setupFirstRunVerifier({
        email: trimmedEmail,
        password: verifierPassword,
        name: verifierName.trim() || undefined,
      });
      setVerifierPassword('');
      setConfirmPassword('');
      onSignIn(result.user, result.token);
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal mengatur password verifikator.'
      );
      // Refresh status in case another session claimed it concurrently
      fetchVerifierStatus().then(setVerifierStatus).catch(() => {});
    } finally {
      setIsLoading(false);
    }
  };

  // Mode Full Akses: Manual Email + Password Verifier Sign In
  const handleManualVerifierSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const trimmedEmail = normalizeEmail(verifierEmail);
    if (!trimmedEmail || !verifierPassword) {
      setAuthError('Email dan password verifikator wajib diisi secara manual.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await loginVerifier({
        email: trimmedEmail,
        password: verifierPassword,
        name: verifierName.trim() || undefined,
      });
      setVerifierPassword('');
      onSignIn(result.user, result.token);
    } catch (err: unknown) {
      const typedErr = err as Error & { needsSetup?: boolean };
      if (typedErr.needsSetup) {
        setVerifierStatus({ configured: false, source: 'unconfigured' });
      }
      setAuthError(
        typedErr.message || 'Email atau password verifikator tidak valid.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const needsFirstRunSetup = verifierStatus?.configured === false;

  return (
    <div className="min-h-screen bg-slate-900/95 flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 py-10">
      {/* Background Subtle Gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-900 to-slate-950 pointer-events-none" />

      <div className="relative w-full max-w-lg space-y-6">
        {/* Brand & App Title Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 text-white font-bold text-2xl shadow-lg shadow-blue-500/20 mb-1">
            P
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            PresensiPro
          </h1>
          <p className="text-xs text-slate-400">
            Sistem Presensi Karyawan Operasional{' '}
            <strong className="text-slate-200">PT Titus Tekform Indonesia</strong>
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-5">
          {onCancel && (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Tampilan Publik (Read-Only)</span>
              </button>
            </div>
          )}

          <div className="text-center space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Pilih Mode Akses Masuk
            </h2>
            <p className="text-xs text-slate-500">
              Tentukan hak akses Anda sebelum masuk ke aplikasi presensi.
            </p>
          </div>

          {/* 2 Mode Selector Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Option 1: Mode Tamu */}
            <button
              type="button"
              onClick={() => handleSelectMode('guest')}
              className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                selectedMode === 'guest'
                  ? 'border-sky-600 bg-sky-50/70 shadow-xs'
                  : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                    selectedMode === 'guest' ? 'text-sky-900' : 'text-slate-800'
                  }`}
                >
                  <Eye className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Mode Tamu</span>
                </span>
                <span
                  className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    selectedMode === 'guest'
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  Read-Only
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">
                Hanya lihat data & unduh laporan (CSV/PDF). Tidak dapat mengubah data.
              </p>
            </button>

            {/* Option 2: Mode Full Akses */}
            <button
              type="button"
              onClick={() => handleSelectMode('full')}
              className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                selectedMode === 'full'
                  ? 'border-blue-600 bg-blue-50/70 shadow-xs'
                  : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                    selectedMode === 'full' ? 'text-blue-950' : 'text-slate-800'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Mode Full Akses</span>
                </span>
                <span
                  className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    selectedMode === 'full'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  Verifikator
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">
                Akses penuh ubah, impor & verifikasi. Wajib login email & password verifikator.
              </p>
            </button>
          </div>

          {/* MODE 1: TAMU (READ-ONLY & DOWNLOAD) */}
          {selectedMode === 'guest' ? (
            <form onSubmit={handleGuestSignIn} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-sky-50/80 border border-sky-200 space-y-2 text-xs text-sky-950">
                <div className="font-bold flex items-center gap-1.5 text-sky-900">
                  <Download className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>Hak Akses Mode Tamu</span>
                </div>
                <ul className="space-y-1 text-[11px] text-sky-900/90 pl-1">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Melihat Dashboard, Rekapitulasi, Matriks Harian, Tren & Data Karyawan</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Mengunduh rekap CSV dan mencetak laporan PDF</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Pengeditan presensi, impor CSV, kiosk & approval cuti dinonaktifkan</span>
                  </li>
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Nama Tamu (Opsional)
                  </label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Tamu / Viewer"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Email (Opsional)
                  </label>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="tamu@titusindo.com"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-all active:scale-[0.99] cursor-pointer"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
                <span>Masuk sebagai Mode Tamu (Read-Only & Unduh)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            /* MODE 2: FULL AKSES (MANUAL EMAIL & PASSWORD VERIFIER) */
            <div className="space-y-4">
              {authError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{authError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setGuestEmail(verifierEmail.trim());
                      setGuestName(verifierName.trim());
                      handleSelectMode('guest');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-rose-300 text-rose-700 hover:bg-rose-100/60 rounded-lg text-[11px] font-semibold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Beralih ke Mode Tamu (Read-Only)</span>
                  </button>
                </div>
              )}

              {isCheckingStatus && !verifierStatus ? (
                <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                  <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  <span>Memeriksa konfigurasi autentikasi verifikator...</span>
                </div>
              ) : needsFirstRunSetup ? (
                /* First-Run Setup Form when VERIFIER_PASSWORD is not configured yet */
                <form onSubmit={handleFirstRunVerifierSetup} className="space-y-3.5 text-xs" autoComplete="off">
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-900">
                      <KeyRound className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Aktivasi Awal Password Verifikator</span>
                    </div>
                    <p className="text-[11px] text-amber-900/90 leading-relaxed">
                      Password verifikator belum dikonfigurasi. Masukkan email verifikator terdaftar dan buat password baru (min. 8 karakter) untuk mengamankan Mode Full Akses.
                    </p>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Email Verifikator
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        value={verifierEmail}
                        onChange={(e) => {
                          setVerifierEmail(e.target.value);
                          setAuthError(null);
                        }}
                        placeholder="Masukkan email verifikator"
                        autoComplete="off"
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white font-mono"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Buat Password Verifikator
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={verifierPassword}
                        onChange={(e) => {
                          setVerifierPassword(e.target.value);
                          setAuthError(null);
                        }}
                        placeholder="Minimal 8 karakter"
                        autoComplete="new-password"
                        minLength={8}
                        className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Konfirmasi Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          setAuthError(null);
                        }}
                        placeholder="Ulangi password verifikator"
                        autoComplete="new-password"
                        minLength={8}
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Nama Tampilan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={verifierName}
                      onChange={(e) => setVerifierName(e.target.value)}
                      placeholder="Contoh: Admin Verifikator"
                      autoComplete="off"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-semibold transition-all shadow-sm active:scale-[0.99] cursor-pointer"
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    <span>Simpan Password & Masuk Full Akses</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                /* Standard Manual Email + Password Login Form */
                <form onSubmit={handleManualVerifierSignIn} className="space-y-3.5 text-xs" autoComplete="off">
                  <div className="p-3 rounded-xl bg-blue-50/80 border border-blue-200 text-blue-950 text-[11px] leading-relaxed flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                    <span>
                      Masukkan <strong>Email</strong> dan <strong>Password</strong> verifikator secara manual untuk mengakses kontrol penuh presensi.
                    </span>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Email Verifikator
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        value={verifierEmail}
                        onChange={(e) => {
                          setVerifierEmail(e.target.value);
                          setAuthError(null);
                        }}
                        placeholder="Masukkan email verifikator"
                        autoComplete="off"
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white font-mono"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={verifierPassword}
                        onChange={(e) => {
                          setVerifierPassword(e.target.value);
                          setAuthError(null);
                        }}
                        placeholder="Masukkan password verifikator"
                        autoComplete="current-password"
                        className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Nama Tampilan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={verifierName}
                      onChange={(e) => setVerifierName(e.target.value)}
                      placeholder="Contoh: Admin Verifikator"
                      autoComplete="off"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-semibold transition-all shadow-sm active:scale-[0.99] cursor-pointer"
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    <span>Verifikasi & Masuk Full Akses</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Policy & Features Security Strip */}
          <div className="pt-3 border-t border-slate-100 space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Mode Full Akses memerlukan verifikasi email & password verifikator terdaftar</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <Eye className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>Mode Tamu menyediakan akses lihat & unduh data tanpa hak ubah</span>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <p className="text-center text-[11px] text-slate-400">
          PT Titus Tekform Indonesia · Taman Tekno Blok L2 No. 6-7
        </p>
      </div>
    </div>
  );
};
