import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Calendar,
  CheckCircle2,
  Users,
  Award,
  ArrowUpRight,
  ChevronRight,
  Download,
  Building,
  Sparkles,
  Search,
  FileSpreadsheet,
  Lock
} from 'lucide-react';
import { Employee, AttendanceRecord } from '../types';
import { PERIOD_MONTHS } from '../utils/dateUtils';
import { calculateMonthlyMatrix, MonthlySummaryReport } from '../utils/matrixUtils';
import { isLockedMonth } from '../utils/attendanceLockUtils';

interface YearlyTrendViewProps {
  records: AttendanceRecord[];
  employees: Employee[];
  selectedMonth: string;
  onSelectMonth: (monthKey: string) => void;
  onSelectEmployee: (emp: Employee) => void;
  onDownloadCsv: () => void;
}

export const YearlyTrendView: React.FC<YearlyTrendViewProps> = ({
  records,
  employees,
  selectedMonth,
  onSelectMonth,
  onSelectEmployee,
  onDownloadCsv,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);

  // Compute monthly reports for all 12 months
  const monthlyReports = useMemo(() => {
    return PERIOD_MONTHS.map((pm) => {
      return calculateMonthlyMatrix(pm.key, employees, records);
    });
  }, [employees, records]);

  // Compute employee yearly summaries across all 12 months
  const employeeYearlySummaries = useMemo(() => {
    return employees.map((emp) => {
      let totalHadirAllYear = 0;
      let totalHoursAllYear = 0;
      let sumPercentages = 0;
      let monthsWithDataCount = 0;

      const monthlyBreakdowns = monthlyReports.map((report) => {
        const row = report.matrixRows.find((r) => r.employee.id === emp.id);
        const masuk = row?.totalMasuk || 0;
        const pct = row?.attendancePercent || 0;
        const hours = row?.totalWorkHours || 0;

        totalHadirAllYear += masuk;
        totalHoursAllYear += hours;

        if (report.totalMasuk > 0) {
          sumPercentages += pct;
          monthsWithDataCount++;
        }

        return {
          monthKey: report.monthKey,
          monthLabel: report.monthLabel,
          totalMasuk: masuk,
          attendancePercent: pct,
          totalWorkHours: hours,
        };
      });

      const avgYearlyPercent =
        monthsWithDataCount > 0 ? Math.round((sumPercentages / monthsWithDataCount) * 10) / 10 : 0;

      return {
        employee: emp,
        monthlyBreakdowns,
        totalHadirAllYear,
        totalHoursAllYear: Math.round(totalHoursAllYear * 10) / 10,
        avgYearlyPercent,
      };
    });
  }, [employees, monthlyReports]);

  // Overall Annual Stats
  const activeMonths = monthlyReports.filter((m) => m.totalMasuk > 0);
  const annualAvgAttendance =
    activeMonths.length > 0
      ? Math.round(
          (activeMonths.reduce((sum, m) => sum + m.avgAttendancePercent, 0) / activeMonths.length) * 10
        ) / 10
      : 0;

  const totalAnnualWorkHours = monthlyReports.reduce((sum, m) => sum + m.totalWorkHours, 0);
  const bestEmployee = [...employeeYearlySummaries].sort(
    (a, b) => b.avgYearlyPercent - a.avgYearlyPercent
  )[0];

  const filteredEmployees = useMemo(() => {
    return employeeYearlySummaries
      .filter((item) => {
        if (!searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase();
        return (
          item.employee.name.toLowerCase().includes(term) ||
          item.employee.department.toLowerCase().includes(term) ||
          (item.employee.office && item.employee.office.toLowerCase().includes(term))
        );
      })
      .sort((a, b) => b.avgYearlyPercent - a.avgYearlyPercent);
  }, [employeeYearlySummaries, searchTerm]);

  return (
    <div className="space-y-4">
      {/* Top Banner Card */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="p-1.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-lg">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                Tren & Rekapitulasi Siklus Tahunan (12 Bulan)
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                April 2026 – Maret 2027
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Analisis siklus 12 bulan kinerja kehadiran seluruh karyawan PT Titus Tekform Indonesia lintas periode.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors shadow-2xs cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Ekspor Rekap 12 Bulan</span>
            </button>
          </div>
        </div>

        {/* 4 Annual KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
          <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
            <span className="text-[11px] font-mono text-zinc-500 block">Rata-rata 12 Bulan</span>
            <p className="text-xl font-black font-mono text-blue-700 dark:text-blue-400 mt-0.5">
              {annualAvgAttendance}%
            </p>
            <span className="text-[10px] text-zinc-400 font-mono mt-0.5 block">Siklus 2026/2027</span>
          </div>

          <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
            <span className="text-[11px] font-mono text-zinc-500 block">Total Jam Akumulasi</span>
            <p className="text-xl font-black font-mono text-zinc-900 dark:text-white mt-0.5">
              {Math.round(totalAnnualWorkHours)}h
            </p>
            <span className="text-[10px] text-zinc-400 font-mono mt-0.5 block">16 Staf WFO</span>
          </div>

          <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
            <span className="text-[11px] font-mono text-zinc-500 block">Kehadiran Tertinggi</span>
            <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 truncate mt-0.5">
              {bestEmployee?.employee.name || '-'}
            </p>
            <span className="text-[10px] text-emerald-600 font-mono mt-0.5 block font-bold">
              {bestEmployee?.avgYearlyPercent}% Rata-rata
            </span>
          </div>

          <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
            <span className="text-[11px] font-mono text-zinc-500 block">Bulan Aktif Dipilih</span>
            <p className="text-sm font-bold text-zinc-900 dark:text-white truncate mt-0.5">
              {PERIOD_MONTHS.find((m) => m.key === selectedMonth)?.label}
            </p>
            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono mt-0.5 block">
              Klik bulan untuk pindah
            </span>
          </div>
        </div>
      </div>

      {/* Monthly Progression Cards Bar */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs space-y-3 transition-colors">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5 font-mono">
            <Calendar className="w-4 h-4 text-blue-600" />
            Ringkasan Kehadiran 12 Bulan (Klik untuk memilih bulan):
          </span>
          <span className="text-[11px] text-zinc-500 font-mono">
            Bulan dipilih: <strong>{selectedMonth}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12 gap-2">
          {monthlyReports.map((report) => {
            const isSelected = selectedMonth === report.monthKey;
            const hasData = report.totalMasuk > 0;
            const isLocked = isLockedMonth(report.monthKey);

            return (
              <button
                key={report.monthKey}
                type="button"
                onClick={() => onSelectMonth(report.monthKey)}
                title={isLocked ? `${report.monthLabel} (Arsip Terkunci)` : report.monthLabel}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-400/40'
                    : hasData
                    ? 'bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200'
                    : 'bg-zinc-50/50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800 text-zinc-400'
                }`}
              >
                <span className="text-[11px] font-bold flex items-center justify-center gap-1 truncate">
                  {isLocked && (
                    <Lock className={`w-2.5 h-2.5 shrink-0 ${isSelected ? 'text-amber-200' : 'text-amber-600 dark:text-amber-400'}`} />
                  )}
                  <span>{report.monthLabel.split(' ')[0]}</span>
                </span>
                <span className="text-[9px] font-mono block opacity-75">
                  '{report.monthLabel.split(' ')[1]}
                </span>

                <div className="my-1.5">
                  <span
                    className={`text-base font-black font-mono block ${
                      isSelected
                        ? 'text-white'
                        : hasData
                        ? 'text-blue-700 dark:text-blue-400'
                        : 'text-zinc-400'
                    }`}
                  >
                    {hasData ? `${report.avgAttendancePercent}%` : '-'}
                  </span>
                </div>

                <span
                  className={`text-[9.5px] font-mono block truncate ${
                    isSelected ? 'text-blue-100' : 'text-zinc-500'
                  }`}
                >
                  {report.totalMasuk} Masuk
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 12-Month Employee Matrix Table */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs transition-colors">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
              Tabel Komparasi Kehadiran Karyawan (12 Bulan)
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Persentase absensi bulanan ke-16 staf PT Titus Tekform Indonesia sepanjang tahun kerja.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari karyawan..."
              className="w-full pl-9 pr-3 py-1.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-xs border-separate border-spacing-0 min-w-[960px]">
            <thead className="bg-[#d4d9df] dark:bg-[#19212d] text-zinc-800 dark:text-zinc-100 font-bold text-[11px] uppercase tracking-wider sticky top-0 z-20">
              <tr>
                <th className="py-2.5 px-1.5 w-12 min-w-[48px] max-w-[48px] text-center sticky left-0 z-30 bg-[#d4d9df] dark:bg-[#19212d] border-b border-r border-zinc-300 dark:border-zinc-700 font-mono">
                  #
                </th>
                <th className="py-2.5 px-3 min-w-[190px] max-w-[220px] sticky left-[48px] z-30 bg-[#d4d9df] dark:bg-[#19212d] border-b border-r border-zinc-300 dark:border-zinc-700 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] whitespace-nowrap">
                  Nama Karyawan
                </th>
                <th className="py-2.5 px-2.5 border-b border-r border-zinc-300 dark:border-zinc-700 whitespace-nowrap">
                  Departemen
                </th>
                {PERIOD_MONTHS.map((pm) => {
                  const isLocked = isLockedMonth(pm.key);
                  return (
                    <th
                      key={pm.key}
                      onClick={() => onSelectMonth(pm.key)}
                      className={`py-2.5 px-2 text-center min-w-[50px] cursor-pointer hover:bg-zinc-300 dark:hover:bg-zinc-800 transition-colors border-b border-r border-zinc-300 dark:border-zinc-700 ${
                        selectedMonth === pm.key ? 'bg-blue-600 text-white' : ''
                      }`}
                      title={`Klik untuk membuka bulan ${pm.label}${isLocked ? ' (Arsip Terkunci)' : ''}`}
                    >
                      <span className="text-[11px] leading-tight flex items-center justify-center gap-0.5">
                        {isLocked && (
                          <Lock className={`w-2.5 h-2.5 shrink-0 ${selectedMonth === pm.key ? 'text-amber-200' : 'text-amber-600 dark:text-amber-400'}`} />
                        )}
                        <span>{pm.shortLabel.split(' ')[0]}</span>
                      </span>
                      <span className="block text-[8.5px] opacity-75 font-mono">'{pm.shortLabel.split(' ')[1]}</span>
                    </th>
                  );
                })}
                <th className="py-2.5 px-2.5 text-center min-w-[65px] bg-blue-100 dark:bg-blue-950 text-blue-950 dark:text-blue-200 font-black border-b border-r border-zinc-300 dark:border-zinc-700">
                  Total Hadir
                </th>
                <th className="py-2.5 px-3 text-center min-w-[75px] bg-indigo-100 dark:bg-indigo-950 text-indigo-950 dark:text-indigo-200 font-black border-b border-zinc-300 dark:border-zinc-700">
                  % Tahunan
                </th>
              </tr>
            </thead>
            <tbody className="text-zinc-800 dark:text-zinc-200">
              {filteredEmployees.map((item, idx) => {
                const emp = item.employee;

                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors group"
                  >
                    <td className="py-2.5 px-1.5 w-12 min-w-[48px] max-w-[48px] text-center font-mono text-zinc-400 sticky left-0 z-20 bg-white dark:bg-[#141923] group-hover:bg-blue-50 dark:group-hover:bg-[#182130] border-b border-r border-zinc-200 dark:border-zinc-800">
                      {idx + 1}
                    </td>

                    <td className="py-2.5 px-3 min-w-[190px] max-w-[220px] sticky left-[48px] z-20 bg-white dark:bg-[#141923] group-hover:bg-blue-50 dark:group-hover:bg-[#182130] border-b border-r border-zinc-200 dark:border-zinc-800 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] whitespace-nowrap">
                      <span
                        onClick={() => onSelectEmployee(emp)}
                        className="font-bold text-zinc-900 dark:text-white block hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer truncate"
                      >
                        {emp.name}
                      </span>
                      <span className="text-[10px] text-zinc-500 font-mono block truncate">
                        {emp.role} {emp.nip ? `• NIK: ${emp.nip}` : ''}
                      </span>
                    </td>

                    <td className="py-2.5 px-2.5 whitespace-nowrap font-medium text-zinc-700 dark:text-zinc-300 border-b border-r border-zinc-200 dark:border-zinc-800">
                      {emp.department}
                    </td>

                    {/* 12 Monthly Breakdown Cells */}
                    {item.monthlyBreakdowns.map((m) => {
                      const isSelected = selectedMonth === m.monthKey;
                      const hasData = m.totalMasuk > 0;

                      return (
                        <td
                          key={m.monthKey}
                          onClick={() => onSelectMonth(m.monthKey)}
                          className={`py-2.5 px-1.5 text-center font-mono cursor-pointer transition-colors border-b border-r border-zinc-200 dark:border-zinc-800 ${
                            isSelected
                              ? 'bg-blue-100/70 dark:bg-blue-950/60 font-bold text-blue-800 dark:text-blue-300'
                              : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/80'
                          }`}
                          title={`${m.monthLabel}: ${m.totalMasuk} Hari (${m.attendancePercent}%)`}
                        >
                          {hasData ? (
                            <span
                              className={`text-[11px] font-bold ${
                                m.attendancePercent >= 85
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : m.attendancePercent >= 70
                                  ? 'text-blue-700 dark:text-blue-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {m.attendancePercent}%
                            </span>
                          ) : (
                            <span className="text-zinc-300 dark:text-zinc-700 text-[10px]">-</span>
                          )}
                        </td>
                      );
                    })}

                    <td className="py-2.5 px-2.5 text-center font-mono font-bold text-blue-900 dark:text-blue-300 bg-blue-50/50 dark:bg-blue-950/30 border-b border-r border-zinc-200 dark:border-zinc-800">
                      {item.totalHadirAllYear} Hari
                    </td>

                    <td className="py-2.5 px-3 text-center bg-indigo-50/50 dark:bg-indigo-950/30 border-b border-r border-zinc-200 dark:border-zinc-800">
                      <span
                        className={`font-mono font-black text-xs px-2 py-0.5 rounded ${
                          item.avgYearlyPercent >= 85
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : item.avgYearlyPercent >= 70
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {item.avgYearlyPercent}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
