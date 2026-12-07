import React, { useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Grid3X3,
  TrendingUp,
  Users,
  Clock,
  CalendarDays,
  FileSpreadsheet,
  Printer,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  FileText,
  Building,
  CheckCircle2,
  CalendarCheck,
  Upload,
  Lock,
  Eye,
  ShieldCheck
} from 'lucide-react';
import { PERIOD_MONTHS } from '../utils/dateUtils';
import { MonthlySummaryReport } from '../utils/matrixUtils';
import { isLockedMonth } from '../utils/attendanceLockUtils';

export type MainTabType = 'dashboard' | 'recap' | 'matrix' | 'yearly' | 'employees' | 'kiosk' | 'leave';

interface SidebarProps {
  currentTab: MainTabType;
  setCurrentTab: (tab: MainTabType) => void;
  selectedMonthId: string;
  onSelectMonth: (monthKey: string) => void;
  monthlySummary: MonthlySummaryReport;
  onDownloadCsv: () => void;
  onOpenPrint: () => void;
  onOpenUploadCsv?: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  employeeCount: number;
  isGuestMode?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  selectedMonthId,
  onSelectMonth,
  monthlySummary,
  onDownloadCsv,
  onOpenPrint,
  onOpenUploadCsv,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  employeeCount,
  isGuestMode = false,
}) => {
  const [isExportSectionOpen, setIsExportSectionOpen] = useState(true);

  const navItems = [
    {
      id: 'dashboard' as MainTabType,
      label: 'Dashboard',
      subtitle: 'Ringkasan & KPI Utama',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'recap' as MainTabType,
      label: 'Rekapitulasi Bulanan',
      subtitle: 'Total Kehadiran & Persentase',
      icon: ClipboardList,
      badge: 'Lengkap',
      badgeColor: 'bg-emerald-600 text-white dark:bg-emerald-500/20 dark:text-emerald-300',
    },
    {
      id: 'matrix' as MainTabType,
      label: 'Matriks Harian (1-31)',
      subtitle: 'Status Harian & Shift 1/2/3',
      icon: Grid3X3,
      badge: 'Harian',
      badgeColor: 'bg-blue-600 text-white dark:bg-blue-500/20 dark:text-blue-300',
    },
    {
      id: 'yearly' as MainTabType,
      label: 'Tren Tahunan',
      subtitle: 'Analisis Siklus 12 Bulan',
      icon: TrendingUp,
      badge: '26/27',
      badgeColor: 'bg-indigo-600 text-white dark:bg-indigo-500/20 dark:text-indigo-300',
    },
    {
      id: 'employees' as MainTabType,
      label: 'Data Karyawan',
      subtitle: 'Kelola Tim & Roster',
      icon: Users,
      badge: `${employeeCount} Staf`,
      badgeColor: 'bg-zinc-700 text-white dark:bg-zinc-700/60 dark:text-zinc-200',
    },
    {
      id: 'kiosk' as MainTabType,
      label: 'Presensi Kiosk',
      subtitle: 'Absensi Fingerprint Hari Ini',
      icon: Clock,
      badge: 'WFO',
      badgeColor: 'bg-teal-600 text-white dark:bg-teal-500/20 dark:text-teal-300',
    },
    {
      id: 'leave' as MainTabType,
      label: 'Cuti & Izin',
      subtitle: 'Pengajuan & Verifikasi Cuti',
      icon: CalendarCheck,
      badge: null,
    },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#dce1e6] dark:bg-[#161c24] text-zinc-800 dark:text-zinc-200 select-none border-r border-[#cfd6dc] dark:border-zinc-800 transition-colors duration-200">
      {/* Brand Header */}
      <div className="p-3.5 sm:p-4 border-b border-[#cfd6dc] dark:border-zinc-800 flex items-center justify-between shrink-0 bg-[#d4d9df] dark:bg-[#131720]">
        <div className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-zinc-950 dark:bg-blue-600 text-white flex items-center justify-center font-black text-sm tracking-wider shadow-sm shrink-0">
            TTI
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <h1 className="font-extrabold text-xs sm:text-sm tracking-tight text-zinc-950 dark:text-white uppercase leading-tight whitespace-nowrap">
                PT. Titus Tekform
              </h1>
              <div className="flex items-center gap-1.5 text-[10.5px] text-zinc-600 dark:text-zinc-400 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                <span className="tracking-wide font-mono text-[10px] font-bold whitespace-nowrap">
                  OPERATIONS & PRESENSI
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Mobile Close Button */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-300 dark:hover:bg-zinc-800 rounded transition-colors cursor-pointer"
          title="Tutup Menu"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Desktop Collapse Toggle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-300 dark:hover:bg-zinc-800 rounded transition-colors cursor-pointer"
          title={isCollapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-4 scrollbar-thin scrollbar-thumb-zinc-300 dark:scrollbar-thumb-zinc-700">
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCurrentTab(item.id);
                  onCloseMobile();
                }}
                title={item.label}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left cursor-pointer group ${
                  isActive
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold shadow-sm'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/80 dark:hover:bg-zinc-800/80 hover:text-zinc-950 dark:hover:text-white'
                } ${isCollapsed ? 'justify-center px-2' : ''}`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 transition-transform ${
                    isActive ? 'scale-105' : 'group-hover:scale-110 text-zinc-500 dark:text-zinc-400'
                  }`}
                />
                {!isCollapsed && (
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs sm:text-[13px] tracking-tight font-bold whitespace-nowrap leading-tight">
                        {item.label}
                      </span>
                      {item.badge && (
                        <span
                          className={`text-[9.5px] px-1.5 py-0.2 rounded-md font-mono font-bold tracking-tight shrink-0 ${
                            item.badgeColor || 'bg-zinc-300 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[10.5px] font-mono truncate block mt-0.5 ${
                        isActive
                          ? 'text-zinc-300 dark:text-zinc-600'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {item.subtitle}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Laporan & Ekspor Box (Industrial style) */}
        {!isCollapsed && (
          <div className="pt-2 border-t border-[#cfd6dc] dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsExportSectionOpen(!isExportSectionOpen)}
              className="w-full flex items-center justify-between p-2 rounded-lg text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <FileText className="w-3.5 h-3.5" />
                Laporan & Ekspor
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${
                  isExportSectionOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isExportSectionOpen && (
              <div className="mt-1 space-y-1.5 pl-1 pr-1">
                <button
                  type="button"
                  onClick={onOpenPrint}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shadow-2xs cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span className="truncate">Laporan PDF & Cetak</span>
                </button>

                <button
                  type="button"
                  onClick={onDownloadCsv}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shadow-2xs cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">Unduh CSV Rekap</span>
                </button>

                {onOpenUploadCsv && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenUploadCsv();
                      onCloseMobile();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/70 transition-colors shadow-2xs cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="truncate">Impor CSV Absen Baru</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Info inside Sidebar */}
      <div className="p-3 border-t border-[#cfd6dc] dark:border-zinc-800 shrink-0 bg-[#d4d9df]/70 dark:bg-[#131720]">
        {!isCollapsed ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-500 dark:text-zinc-400 font-mono">Bulan Aktif:</span>
              <span className="font-bold text-zinc-900 dark:text-zinc-100 font-mono text-[11px] bg-white dark:bg-zinc-900 px-2 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 inline-flex items-center gap-1">
                {isLockedMonth(selectedMonthId) && (
                  <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                )}
                <span>{monthlySummary.monthLabel}</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-amber-800 dark:text-amber-300 font-semibold font-mono">
              <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Arsip Terkunci: Apr–Nov 2026</span>
            </div>
            {isGuestMode ? (
              <div className="flex items-center gap-1.5 text-[10px] text-sky-700 dark:text-sky-400 font-semibold font-mono">
                <Eye className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Akses Publik · Read-Only</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold font-mono">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Full Akses · Tersimpan otomatis</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex justify-center" title="Arsip Apr–Nov 2026 Terkunci & Tersimpan Otomatis">
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-all duration-300 z-30 ${
          isCollapsed ? 'w-20' : 'w-72 xl:w-80'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Backdrop & Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 left-0 max-w-xs w-full shadow-2xl z-50">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
