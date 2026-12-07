import React from 'react';
import {
  TrendingUp,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Users,
  Grid3X3,
  ClipboardList,
  ChevronRight,
  ArrowUpRight,
  Building,
  Award,
  Sparkles,
  Layers,
  Lock
} from 'lucide-react';
import { Employee, AttendanceRecord } from '../types';
import { MonthlySummaryReport } from '../utils/matrixUtils';
import { AttendanceTrendChart } from './AttendanceTrendChart';
import { MainTabType } from './Sidebar';
import { isLockedMonth } from '../utils/attendanceLockUtils';

interface DashboardViewProps {
  summary: MonthlySummaryReport;
  records: AttendanceRecord[];
  employees: Employee[];
  selectedMonth: string;
  onSelectMonth: (monthKey: string) => void;
  onSelectEmployee: (emp: Employee) => void;
  onSwitchTab: (tab: MainTabType) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  summary,
  records,
  employees,
  selectedMonth,
  onSelectMonth,
  onSelectEmployee,
  onSwitchTab,
}) => {
  // Top 4 Performers & Department stats
  const sortedByAttendance = [...summary.matrixRows].sort(
    (a, b) => b.attendancePercent - a.attendancePercent
  );
  const topPerformers = sortedByAttendance.slice(0, 4);

  // Group by department for distribution widget
  const departmentStats = React.useMemo(() => {
    const deptMap = new Map<string, { totalHadir: number; totalEmp: number }>();
    summary.matrixRows.forEach((r) => {
      const d = r.employee.department;
      const current = deptMap.get(d) || { totalHadir: 0, totalEmp: 0 };
      deptMap.set(d, {
        totalHadir: current.totalHadir + r.totalMasuk,
        totalEmp: current.totalEmp + 1,
      });
    });

    return Array.from(deptMap.entries())
      .map(([name, data]) => {
        const expected = data.totalEmp * summary.workdaysCount;
        const rate = expected > 0 ? Math.min(100, Math.round((data.totalHadir / expected) * 100)) : 0;
        return { name, ...data, rate, expected };
      })
      .sort((a, b) => b.rate - a.rate);
  }, [summary.matrixRows, summary.workdaysCount]);

  // Status breakdown array
  const totalAllStatuses =
    summary.totalH +
    summary.totalI +
    summary.totalC +
    summary.totalS +
    summary.totalA +
    summary.totalX || 1;

  const statusBreakdown = [
    { code: 'H', label: 'Hadir WFO di Kantor', count: summary.totalMasuk, color: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
    { code: 'I', label: 'Izin (I)', count: summary.totalI, color: 'bg-indigo-500', text: 'text-indigo-700 dark:text-indigo-400' },
    { code: 'C', label: 'Cuti (C)', count: summary.totalC, color: 'bg-orange-500', text: 'text-orange-700 dark:text-orange-400' },
    { code: 'S', label: 'Sakit (S)', count: summary.totalS, color: 'bg-rose-500', text: 'text-rose-700 dark:text-rose-400' },
    { code: 'X', label: 'Libur (X)', count: summary.totalX, color: 'bg-zinc-400', text: 'text-zinc-600 dark:text-zinc-400' },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* 1. Rata-rata Kehadiran */}
        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs transition-colors">
          <span className="text-[11px] font-mono font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
            Rata-rata Hadir
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black font-mono text-blue-700 dark:text-blue-400">
              {summary.avgAttendancePercent}%
            </span>
          </div>
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-1 block">
            {summary.totalMasuk} / {summary.employeeCount * summary.workdaysCount} presensi
          </span>
        </div>

        {/* 2. Total Hadir (Masuk WFO) */}
        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs transition-colors">
          <span className="text-[11px] font-mono font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
            Total Hadir (WFO)
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
              {summary.totalMasuk}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">Hari</span>
          </div>
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-semibold mt-1 block">
            100% Presensi Kantor
          </span>
        </div>

        {/* 3. Izin & Cuti */}
        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs transition-colors">
          <span className="text-[11px] font-mono font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
            Izin & Cuti
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black font-mono text-indigo-700 dark:text-indigo-400">
              {summary.totalI + summary.totalC + summary.totalS}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">Hari</span>
          </div>
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-1 block">
            Izin, Cuti & Sakit
          </span>
        </div>

        {/* 5. Total Jam Kerja */}
        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs transition-colors">
          <span className="text-[11px] font-mono font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
            Total Jam Kerja
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
              {summary.totalWorkHours}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">Jam</span>
          </div>
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-1 block">
            ~{summary.totalMasuk > 0 ? (summary.totalWorkHours / summary.totalMasuk).toFixed(1) : 0} Jam/Hadir
          </span>
        </div>

        {/* 6. Karyawan & Hari Kerja */}
        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs transition-colors">
          <span className="text-[11px] font-mono font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
            Staf & Hari Kerja
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
              {summary.employeeCount}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">Staf</span>
          </div>
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-1 block">
            {summary.workdaysCount} Hari Kerja Efektif
          </span>
        </div>
      </div>

      {/* Status Breakdown Bar Strip */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs space-y-3 transition-colors">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-zinc-900 dark:text-zinc-100">
              Distribusi Status Presensi Bulan {summary.monthLabel}
            </span>
            {isLockedMonth(summary.monthKey) && (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-800">
                <Lock className="w-3 h-3" />
                <span>Arsip Terkunci</span>
              </span>
            )}
            <span className="text-[10px] font-mono text-zinc-500 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded">
              Total {summary.totalMasuk} Masuk WFO
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSwitchTab('matrix')}
            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Buka Matriks Harian (1-31) →</span>
          </button>
        </div>

        {/* Progress Bar Visual */}
        <div className="w-full h-3 rounded-full overflow-hidden flex bg-zinc-200 dark:bg-zinc-800 shadow-inner">
          {statusBreakdown.map((item) => {
            if (item.count === 0) return null;
            const pct = (item.count / totalAllStatuses) * 100;
            return (
              <div
                key={item.code}
                style={{ width: `${pct}%` }}
                className={`${item.color} h-full transition-all`}
                title={`${item.label}: ${item.count} (${pct.toFixed(1)}%)`}
              />
            );
          })}
        </div>

        {/* Status Count Chips */}
        <div className="flex items-center gap-3 sm:gap-4 flex-wrap text-xs font-mono pt-1">
          {statusBreakdown.map((item) => (
            <div key={item.code} className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${item.color}`}></span>
              <span className="text-zinc-500 dark:text-zinc-400">{item.label}:</span>
              <span className={`font-bold ${item.text}`}>{item.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Attendance Trend Chart Component */}
      <AttendanceTrendChart
        records={records}
        employees={employees}
        selectedMonth={selectedMonth}
        onSelectMonth={onSelectMonth}
      />

      {/* Top 4 Performers & Attention Needed Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top 4 Performers */}
        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xs transition-colors space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <div className="p-1 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-md">
                <Award className="w-4 h-4" />
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Kehadiran Tertinggi Bulan {summary.monthLabel}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onSwitchTab('recap')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Lihat Semua →
            </button>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {topPerformers.map((row, idx) => (
              <div
                key={row.employee.id}
                onClick={() => onSelectEmployee(row.employee)}
                className="py-2.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 px-2 rounded-lg transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono font-bold text-[10px] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-xs text-zinc-900 dark:text-zinc-100 truncate">
                      {row.employee.name}
                    </p>
                    <p className="text-[10px] text-zinc-500 font-mono truncate">
                      {row.employee.department} · Kantor {row.employee.office || 'Tekno'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 font-mono shrink-0">
                  <span className="text-[11px] text-zinc-500">
                    {row.totalMasuk} / {summary.workdaysCount} Hari
                  </span>
                  <span className="text-xs font-black text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                    {row.attendancePercent}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Distribusi Kehadiran per Departemen */}
        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xs transition-colors space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <div className="p-1 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-md">
                <Building className="w-4 h-4" />
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Distribusi Kehadiran Departemen
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onSwitchTab('recap')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Lihat Rekap →
            </button>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {departmentStats.map((dept, idx) => (
              <div
                key={dept.name}
                className="py-2.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 px-2 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-mono font-bold text-[10px] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-xs text-zinc-900 dark:text-zinc-100 truncate">
                      {dept.name}
                    </p>
                    <p className="text-[10px] text-zinc-500 font-mono truncate">
                      {dept.totalEmp} Staf · Kuota {dept.expected} Presensi
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 font-mono shrink-0">
                  <span className="text-[11px] text-zinc-500">
                    {dept.totalHadir} Hadir
                  </span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded border ${
                    dept.rate >= 80
                      ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800'
                      : 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800'
                  }`}>
                    {dept.rate}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
