import React, { useState, useEffect } from 'react';
import {
  Menu,
  ChevronDown,
  Sun,
  Moon,
  Clock,
  Laptop,
  CheckCircle2,
  FileSpreadsheet,
  Printer,
  Calendar,
  Layers,
  ChevronRight,
  ShieldCheck,
  UserCheck,
  Upload,
  Lock,
  Eye,
  Plus,
  X
} from 'lucide-react';
import { PERIOD_MONTHS } from '../utils/dateUtils';
import { MainTabType } from './Sidebar';
import { GoogleUser } from '../types/auth';
import { isLockedMonth } from '../utils/attendanceLockUtils';
import {
  getRegisteredVerifierEmails,
  addRegisteredVerifierEmail,
  removeRegisteredVerifierEmail,
  fetchServerVerifiers,
  addServerVerifier,
  removeServerVerifier,
  PRIMARY_VERIFIER_EMAIL,
  normalizeEmail,
} from '../utils/authUtils';

interface TopNavbarProps {
  currentTab: MainTabType;
  selectedMonthId: string;
  onSelectMonth: (monthKey: string) => void;
  onOpenMobileSidebar: () => void;
  onOpenPrint: () => void;
  onDownloadCsv: () => void;
  onOpenUploadCsv?: () => void;
  googleUser: GoogleUser | null;
  onLogout?: () => void;
  isVerifierActive?: boolean;
  onToggleVerifier?: () => void;
  isGuestMode?: boolean;
  authToken?: string | null;
  onOpenLogin?: () => void;
}

export type ThemeMode = 'light' | 'dark' | 'time' | 'system';

export const TopNavbar: React.FC<TopNavbarProps> = ({
  currentTab,
  selectedMonthId,
  onSelectMonth,
  onOpenMobileSidebar,
  onOpenPrint,
  onDownloadCsv,
  onOpenUploadCsv,
  googleUser,
  onLogout,
  isVerifierActive = true,
  onToggleVerifier,
  isGuestMode = false,
  authToken = null,
  onOpenLogin,
}) => {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      return (localStorage.getItem('titus_theme_mode') as ThemeMode) || 'light';
    } catch {
      return 'light';
    }
  });

  const [isThemeDropdownOpen, setIsThemeDropdownOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [verifierEmails, setVerifierEmails] = useState<string[]>(() =>
    getRegisteredVerifierEmails()
  );
  const [newVerifierInput, setNewVerifierInput] = useState('');
  const [verifierMsg, setVerifierMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isGuestMode || !authToken) return;
    let cancelled = false;
    fetchServerVerifiers(authToken)
      .then((emails) => {
        if (!cancelled) {
          setVerifierEmails(emails);
        }
      })
      .catch(() => {
        // Keep local fallback if request fails
      });
    return () => {
      cancelled = true;
    };
  }, [isGuestMode, authToken]);

  // Apply theme class to document.documentElement
  useEffect(() => {
    try {
      localStorage.setItem('titus_theme_mode', themeMode);
      let isDark = false;

      if (themeMode === 'dark') {
        isDark = true;
      } else if (themeMode === 'light') {
        isDark = false;
      } else if (themeMode === 'time') {
        const h = new Date().getHours();
        isDark = h >= 18 || h < 6;
      } else {
        isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      }

      if (isDark) {
        document.documentElement.classList.add('dark');
        document.documentElement.style.colorScheme = 'dark';
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.style.colorScheme = 'light';
      }
    } catch (e) {
      console.error('Error applying theme:', e);
    }
  }, [themeMode]);

  const tabLabels: Record<MainTabType, { title: string; subtitle: string }> = {
    dashboard: { title: 'Dashboard Utama', subtitle: 'Ringkasan & KPI Presensi Karyawan' },
    recap: { title: 'Rekapitulasi Bulanan', subtitle: 'Laporan Akumulasi Kehadiran & Persentase' },
    matrix: { title: 'Matriks Harian (1-31)', subtitle: 'Pencatatan Status Harian & Shift Pabrik' },
    yearly: { title: 'Tren Tahunan', subtitle: 'Analisis Siklus Presensi 12 Bulan (Apr 2026 – Mar 2027)' },
    employees: { title: 'Data Karyawan', subtitle: 'Daftar Karyawan & Roster PT Titus Tekform Indonesia' },
    kiosk: { title: 'Presensi Kiosk', subtitle: 'Mesin Absensi Fingerprint & Check-in Kantor' },
    leave: { title: 'Pengajuan Cuti & Izin', subtitle: 'Manajemen Permohonan Cuti dan Izin Kerja' },
  };

  const currentTabInfo = tabLabels[currentTab] || tabLabels.dashboard;
  const currentMonthLabel =
    PERIOD_MONTHS.find((m) => m.key === selectedMonthId)?.label || selectedMonthId;

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#131720]/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 transition-colors duration-200">
      {/* Top Header Row */}
      <div className="px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        {/* Left: Mobile Sidebar Toggle + Title Breadcrumbs */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
            title="Buka Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              <span className="hidden sm:inline">PT. Titus Tekform</span>
              <ChevronRight className="w-3 h-3 text-zinc-400 hidden sm:inline" />
              <span className="font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wide">
                {currentTabInfo.title}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight whitespace-nowrap">
              {currentTabInfo.subtitle}
            </h2>
          </div>
        </div>

        {/* Right: Quick Action Buttons, Theme Switcher & User Profile */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Access Mode indicator badge */}
          {isGuestMode ? (
            <div className="flex items-center gap-1.5">
              <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/80">
                <Eye className="w-3.5 h-3.5" />
                <span>Publik · Read-Only</span>
              </div>
              {onOpenLogin && (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/70 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors cursor-pointer shadow-2xs"
                  title="Masuk sebagai Verifikator (Full Akses)"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Login Verifikator</span>
                </button>
              )}
            </div>
          ) : (
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Full Akses · Tersimpan otomatis</span>
            </div>
          )}

          {/* Upload CSV Baru */}
          {onOpenUploadCsv && (
            <button
              type="button"
              onClick={onOpenUploadCsv}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/70 border border-amber-300 dark:border-amber-800 rounded-lg transition-colors cursor-pointer shadow-2xs"
              title="Impor Data CSV Absensi Baru (April–November 2026 Tetap Terkunci)"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload CSV</span>
            </button>
          )}

          {/* Quick CSV Export */}
          <button
            type="button"
            onClick={onDownloadCsv}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 rounded-lg transition-colors cursor-pointer shadow-2xs"
            title="Unduh Data CSV Rekapitulasi"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>CSV</span>
          </button>

          {/* Quick Print Report */}
          <button
            type="button"
            onClick={onOpenPrint}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer shadow-2xs"
            title="Cetak Laporan PDF Bulanan"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>

          {/* Theme Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsThemeDropdownOpen(!isThemeDropdownOpen)}
              className="p-2 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors border border-zinc-200 dark:border-zinc-700 flex items-center gap-1 cursor-pointer"
              title="Ganti Tema Tampilan (Terang / Gelap)"
            >
              {themeMode === 'dark' ? (
                <Moon className="w-4 h-4 text-amber-400" />
              ) : themeMode === 'time' ? (
                <Clock className="w-4 h-4 text-blue-500" />
              ) : themeMode === 'system' ? (
                <Laptop className="w-4 h-4 text-purple-500" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500" />
              )}
              <ChevronDown className="w-3 h-3 text-zinc-400" />
            </button>

            {isThemeDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsThemeDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white dark:bg-[#161c24] border border-zinc-300 dark:border-zinc-700 shadow-xl py-1.5 z-50 text-xs text-zinc-800 dark:text-zinc-200 animate-in fade-in duration-100">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-mono border-b border-zinc-100 dark:border-zinc-800">
                    Mode Tema Tampilan
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setThemeMode('light');
                      setIsThemeDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer ${
                      themeMode === 'light' ? 'font-bold text-blue-600 dark:text-blue-400' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Sun className="w-4 h-4 text-amber-500" />
                      <span>Terang (Light Mode)</span>
                    </div>
                    {themeMode === 'light' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setThemeMode('dark');
                      setIsThemeDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer ${
                      themeMode === 'dark' ? 'font-bold text-blue-600 dark:text-blue-400' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Moon className="w-4 h-4 text-amber-400" />
                      <span>Gelap (Dark Mode)</span>
                    </div>
                    {themeMode === 'dark' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setThemeMode('time');
                      setIsThemeDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer ${
                      themeMode === 'time' ? 'font-bold text-blue-600 dark:text-blue-400' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-500" />
                      <div>
                        <span>Otomatis (Jadwal Waktu)</span>
                        <span className="block text-[10px] text-zinc-400 font-normal">
                          Gelap 18:00–06:00, Terang 06:00–18:00
                        </span>
                      </div>
                    </div>
                    {themeMode === 'time' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setThemeMode('system');
                      setIsThemeDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer ${
                      themeMode === 'system' ? 'font-bold text-blue-600 dark:text-blue-400' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Laptop className="w-4 h-4 text-purple-500" />
                      <span>Deteksi Sistem OS</span>
                    </div>
                    {themeMode === 'system' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* User Profile Chip */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
              className="flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors cursor-pointer text-left"
            >
              <div
                className={`w-7 h-7 rounded-lg text-white font-bold text-xs flex items-center justify-center shrink-0 ${
                  isGuestMode ? 'bg-sky-600' : 'bg-blue-600'
                }`}
              >
                {isGuestMode ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : googleUser?.name ? (
                  googleUser.name.charAt(0).toUpperCase()
                ) : (
                  'M'
                )}
              </div>
              <div className="hidden sm:block leading-tight">
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 block">
                  {googleUser?.name || (isGuestMode ? 'Tamu' : 'Mario')}
                </span>
                <span
                  className={`text-[10px] font-mono block ${
                    isGuestMode
                      ? 'text-sky-700 dark:text-sky-400 font-semibold'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {isGuestMode ? 'Publik · Read-Only' : 'Full Akses · Verifikator'}
                </span>
              </div>
              <ChevronDown className="w-3 h-3 text-zinc-400 hidden sm:block" />
            </button>

            {isUserDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsUserDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-72 rounded-xl bg-white dark:bg-[#161c24] border border-zinc-300 dark:border-zinc-700 shadow-xl p-3 z-50 text-xs text-zinc-800 dark:text-zinc-200 animate-in fade-in duration-100">
                  <div className="flex items-center gap-2.5 pb-2.5 border-b border-zinc-200 dark:border-zinc-800">
                    <div
                      className={`w-9 h-9 rounded-xl text-white font-black text-sm flex items-center justify-center shrink-0 shadow-inner ${
                        isGuestMode ? 'bg-sky-600' : 'bg-blue-600'
                      }`}
                    >
                      {isGuestMode ? (
                        <Eye className="w-4 h-4" />
                      ) : googleUser?.name ? (
                        googleUser.name.charAt(0).toUpperCase()
                      ) : (
                        'P'
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {googleUser?.name || (isGuestMode ? 'Tamu (Read-Only)' : 'PC Server Titusindo')}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                        {googleUser?.email || PRIMARY_VERIFIER_EMAIL}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 space-y-1 text-[11px] text-zinc-600 dark:text-zinc-400 font-mono">
                    <div className="flex justify-between gap-2">
                      <span>Mode Akses:</span>
                      <span
                        className={`font-bold ${
                          isGuestMode
                            ? 'text-sky-700 dark:text-sky-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isGuestMode ? 'Tamu (Read-Only)' : 'Full Akses'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Hak Unduh:</span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                        CSV & Cetak PDF
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Hak Ubah Data:</span>
                      <span
                        className={`font-semibold ${
                          isGuestMode
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isGuestMode ? 'Dinonaktifkan' : 'Aktif (Verifikator)'}
                      </span>
                    </div>
                  </div>

                  {isGuestMode ? (
                    <div className="mt-2.5 pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[10.5px] text-sky-900 dark:text-sky-200 leading-snug">
                        Anda mengakses dalam <strong>Mode Publik (Read-Only)</strong>. Hanya dapat melihat &amp; mengunduh laporan tanpa mengubah data.
                      </div>
                      {onOpenLogin && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsUserDropdownOpen(false);
                            onOpenLogin();
                          }}
                          className="w-full py-1.5 px-2.5 flex items-center justify-center gap-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Masuk sebagai Verifikator</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Verifikator Presensi Toggle & Status */}
                      <div className="mt-2.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <ShieldCheck
                              className={`w-3.5 h-3.5 ${
                                isVerifierActive ? 'text-emerald-600' : 'text-zinc-400'
                              }`}
                            />
                            <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                              Status Verifikator
                            </span>
                          </div>
                          {onToggleVerifier ? (
                            <button
                              type="button"
                              onClick={onToggleVerifier}
                              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-all cursor-pointer ${
                                isVerifierActive
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                                  : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 border border-zinc-300 dark:border-zinc-700'
                              }`}
                            >
                              {isVerifierActive ? '✓ Aktif' : 'Nonaktif'}
                            </button>
                          ) : (
                            <span className="text-[10px] font-mono font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                              ✓ Aktif
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-1 leading-tight">
                          {isVerifierActive
                            ? 'Berwenang mengedit presensi periode terbuka & staf Sales.'
                            : 'Mode pratinjau tanpa edit aktif sementara.'}
                        </p>
                      </div>

                      {/* Registered Verifier Emails Management */}
                      <div className="mt-2.5 pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10.5px] font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                            <UserCheck className="w-3 h-3 text-blue-600" />
                            Email Verifikator Terdaftar
                          </span>
                          <span className="text-[10px] font-mono text-zinc-400">
                            {verifierEmails.length}
                          </span>
                        </div>
                        <div className="max-h-24 overflow-y-auto space-y-1">
                          {verifierEmails.map((em) => {
                            const isPrimary =
                              normalizeEmail(em) === normalizeEmail(PRIMARY_VERIFIER_EMAIL);
                            return (
                              <div
                                key={em}
                                className="flex items-center justify-between gap-1.5 px-2 py-1 rounded bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[10px] font-mono"
                              >
                                <span className="truncate text-zinc-700 dark:text-zinc-300">
                                  {em}
                                </span>
                                {isPrimary ? (
                                  <span className="text-[9px] font-sans font-bold text-blue-600 dark:text-blue-400 shrink-0">
                                    Utama
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const res = authToken
                                        ? await removeServerVerifier(authToken, em)
                                        : removeRegisteredVerifierEmail(em);
                                      setVerifierEmails(res.emails);
                                      setVerifierMsg(res.ok ? null : res.error || null);
                                    }}
                                    className="text-zinc-400 hover:text-rose-600 cursor-pointer shrink-0"
                                    title="Hapus email verifikator"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1 pt-0.5">
                          <input
                            type="email"
                            value={newVerifierInput}
                            onChange={(e) => {
                              setNewVerifierInput(e.target.value);
                              setVerifierMsg(null);
                            }}
                            placeholder="Tambah email verifikator..."
                            className="flex-1 min-w-0 px-2 py-1 text-[10.5px] font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const res = authToken
                                ? await addServerVerifier(authToken, newVerifierInput)
                                : addRegisteredVerifierEmail(newVerifierInput);
                              setVerifierEmails(res.emails);
                              if (res.ok) {
                                setNewVerifierInput('');
                                setVerifierMsg('Verifikator ditambahkan.');
                              } else {
                                setVerifierMsg(res.error || 'Gagal menambah email.');
                              }
                            }}
                            className="p-1 bg-blue-600 hover:bg-blue-700 text-white rounded cursor-pointer shrink-0"
                            title="Tambah Email Verifikator"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {verifierMsg && (
                          <p className="text-[10px] text-blue-600 dark:text-blue-400">
                            {verifierMsg}
                          </p>
                        )}
                      </div>
                    </>
                  )}

                  {onLogout && !isGuestMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserDropdownOpen(false);
                        onLogout();
                      }}
                      className="mt-3 w-full py-1.5 text-center text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer border border-rose-200 dark:border-rose-900/60"
                    >
                      Keluar Sesi Verifikator
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Month Period Switcher Bar (April 2026 – Maret 2027) */}
      <div className="px-3 sm:px-6 py-2 bg-zinc-50/95 dark:bg-[#0e121a]/95 border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 font-mono">
            Periode:
          </span>
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto scrollbar-thin py-0.5 pr-6 flex items-center gap-1.5">
          {PERIOD_MONTHS.map((pm) => {
            const isSelected = selectedMonthId === pm.key;
            const isLocked = isLockedMonth(pm.key);
            return (
              <button
                key={pm.key}
                type="button"
                onClick={() => onSelectMonth(pm.key)}
                title={isLocked ? `${pm.label} (Data Tersimpan & Terkunci Permanen)` : pm.label}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 inline-flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-400/40'
                    : 'bg-white dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700'
                }`}
              >
                {isLocked && (
                  <Lock className={`w-3 h-3 shrink-0 ${isSelected ? 'text-amber-200' : 'text-amber-600 dark:text-amber-400'}`} />
                )}
                <span>{pm.label}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden 2xl:flex items-center gap-1 text-[11px] text-zinc-500 font-mono shrink-0 pl-2">
          <span>Siklus Kerja 2026/2027</span>
        </div>
      </div>
    </header>
  );
};
