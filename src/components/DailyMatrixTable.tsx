import React, { useState, useMemo } from 'react';
import {
  Grid3X3,
  Calendar,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Info,
  Building,
  Eye,
  FileSpreadsheet,
  Printer,
  Lock
} from 'lucide-react';
import { Employee, AttendanceRecord } from '../types';
import { MonthlySummaryReport, DayMatrixCell, EmployeeMatrixRow } from '../utils/matrixUtils';
import { isLockedMonth } from '../utils/attendanceLockUtils';

interface DailyMatrixTableProps {
  summary: MonthlySummaryReport;
  onSelectCell: (cell: DayMatrixCell, emp: Employee) => void;
  onSelectEmployee: (emp: Employee) => void;
  onDownloadCsv: () => void;
  onOpenPrint: () => void;
}

export const DailyMatrixTable: React.FC<DailyMatrixTableProps> = ({
  summary,
  onSelectCell,
  onSelectEmployee,
  onDownloadCsv,
  onOpenPrint,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'H' | 'leave' | 'X'>('all');
  const [deptFilter, setDeptFilter] = useState('all');

  const daysNumbers = Array.from({ length: summary.daysCount }, (_, i) => i + 1);

  // Unique departments for filter
  const departments = useMemo(() => {
    return Array.from(new Set(summary.matrixRows.map((r) => r.employee.department))).sort();
  }, [summary.matrixRows]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    return summary.matrixRows.filter((row) => {
      // Search by employee name or role
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesName = row.employee.name.toLowerCase().includes(term);
        const matchesDept = row.employee.department.toLowerCase().includes(term);
        const matchesRole = row.employee.role.toLowerCase().includes(term);
        if (!matchesName && !matchesDept && !matchesRole) return false;
      }

      // Department filter
      if (deptFilter !== 'all' && row.employee.department !== deptFilter) {
        return false;
      }

      // Status filter
      if (statusFilter === 'H' && row.totalH === 0) return false;
      if (statusFilter === 'leave' && row.totalI + row.totalC + row.totalS === 0) return false;
      if (statusFilter === 'X' && row.totalX === 0) return false;

      return true;
    });
  }, [summary.matrixRows, searchTerm, deptFilter, statusFilter]);

  // Render cell badge with exact industrial styling
  const renderCellBadge = (cell: DayMatrixCell) => {
    switch (cell.statusCode) {
      case 'H':
        return (
          <span className="w-6 h-6 rounded flex items-center justify-center font-mono font-bold text-[11px] bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 shadow-2xs">
            H
          </span>
        );
      case 'I':
        return (
          <span className="w-6 h-6 rounded flex items-center justify-center font-mono font-bold text-[11px] bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800 shadow-2xs">
            I
          </span>
        );
      case 'C':
        return (
          <span className="w-6 h-6 rounded flex items-center justify-center font-mono font-bold text-[11px] bg-orange-100 dark:bg-orange-950/80 text-orange-800 dark:text-orange-300 border border-orange-300 dark:border-orange-800 shadow-2xs">
            C
          </span>
        );
      case 'S':
        return (
          <span className="w-6 h-6 rounded flex items-center justify-center font-mono font-bold text-[11px] bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800 shadow-2xs">
            S
          </span>
        );
      case 'A':
        return (
          <span className="w-6 h-6 rounded flex items-center justify-center font-mono font-bold text-[11px] bg-red-200 dark:bg-red-950 text-red-900 dark:text-red-300 border border-red-400 dark:border-red-800 shadow-2xs">
            A
          </span>
        );
      case 'X':
        return (
          <span className="w-6 h-6 rounded flex items-center justify-center font-mono text-[10px] text-zinc-400 dark:text-zinc-600 bg-zinc-200/70 dark:bg-zinc-800/60 border border-zinc-300/80 dark:border-zinc-700/80">
            X
          </span>
        );
      default:
        return (
          <span className="w-6 h-6 rounded flex items-center justify-center font-mono text-[10px] text-zinc-300 dark:text-zinc-700">
            -
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Info & Filter Bar */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="p-1.5 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-lg">
                <Grid3X3 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                Matriks Presensi Harian (Hari 1 s/d {summary.daysCount})
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                {summary.monthLabel}
              </span>
              {isLockedMonth(summary.monthKey) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  <Lock className="w-3 h-3" />
                  <span>Arsip Terkunci</span>
                </span>
              )}
              <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-700">
                {summary.workdaysCount} Hari Kerja Efektif · {summary.weekendCount} Hari Libur
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Pencatatan visual status harian seluruh staf PT Titus Tekform Indonesia. Klik pada sel tanggal untuk melihat rincian jam masuk & pulang.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors shadow-2xs cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={onOpenPrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Matriks</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-zinc-200 dark:border-zinc-800">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama karyawan..."
              className="w-full pl-9 pr-3 py-1.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Department Filter */}
          <div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Semua Departemen</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Status Filter Pills */}
          <div className="sm:col-span-2 flex items-center gap-1 overflow-x-auto pb-0.5">
            <span className="text-[11px] font-mono text-zinc-500 mr-1 shrink-0">Filter Status:</span>
            {[
              { id: 'all', label: 'Semua' },
              { id: 'H', label: 'Hadir (H)' },
              { id: 'leave', label: 'Izin/Cuti' },
              { id: 'X', label: 'Libur (X)' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id as any)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  statusFilter === st.id
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-2xs'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Matrix Table Container */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs transition-colors">
        <div className="overflow-x-auto max-h-[72vh] relative scrollbar-thin">
          <table className="w-full text-left text-xs border-separate border-spacing-0">
            {/* Table Header */}
            <thead className="sticky top-0 z-20 bg-[#d4d9df] dark:bg-[#19212d] text-zinc-800 dark:text-zinc-100 font-bold text-[11px]">
              <tr>
                {/* Fixed Left Header Columns */}
                <th className="py-2.5 px-1.5 w-12 min-w-[48px] max-w-[48px] text-center sticky left-0 z-30 bg-[#d4d9df] dark:bg-[#19212d] border-b border-r border-zinc-300 dark:border-zinc-700 font-mono">
                  #
                </th>
                <th className="py-2.5 px-3 min-w-[190px] max-w-[210px] sticky left-[48px] z-30 bg-[#d4d9df] dark:bg-[#19212d] border-b border-r border-zinc-300 dark:border-zinc-700 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] whitespace-nowrap">
                  Nama Karyawan
                </th>

                {/* Day Columns 1 to 30/31 */}
                {summary.matrixRows[0]?.days.map((d) => (
                  <th
                    key={d.day}
                    className={`py-2 px-0.5 text-center w-8 min-w-[32px] max-w-[32px] border-b border-r border-zinc-300 dark:border-zinc-700 font-mono shrink-0 ${
                      d.isWeekend
                        ? 'bg-zinc-300/80 dark:bg-zinc-800/90 text-rose-700 dark:text-rose-400 font-bold'
                        : 'text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    <span className="block text-xs leading-none">
                      {String(d.day).padStart(2, '0')}
                    </span>
                    <span className="block text-[9px] mt-0.5 opacity-75">
                      {d.dayName.charAt(0)}
                    </span>
                  </th>
                ))}

                {/* Summary Metric Header Columns */}
                <th className="py-2.5 px-2 text-center min-w-[40px] bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-b border-r border-zinc-300 dark:border-zinc-700">
                  H
                </th>
                <th className="py-2.5 px-2 text-center min-w-[54px] bg-blue-100/70 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 font-bold border-b border-r border-zinc-300 dark:border-zinc-700">
                  Masuk
                </th>
                <th className="py-2.5 px-2 text-center min-w-[38px] bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-b border-r border-zinc-300 dark:border-zinc-700">
                  I
                </th>
                <th className="py-2.5 px-2 text-center min-w-[38px] bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border-b border-r border-zinc-300 dark:border-zinc-700">
                  C
                </th>
                <th className="py-2.5 px-2 text-center min-w-[38px] bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-b border-r border-zinc-300 dark:border-zinc-700">
                  S
                </th>
                <th className="py-2.5 px-2 text-center min-w-[38px] bg-red-100 dark:bg-red-950/50 text-red-800 dark:text-red-300 border-b border-r border-zinc-300 dark:border-zinc-700">
                  A
                </th>
                <th className="py-2.5 px-2 text-center min-w-[56px] font-mono text-zinc-700 dark:text-zinc-300 border-b border-r border-zinc-300 dark:border-zinc-700">
                  Jam
                </th>
                <th className="py-2.5 px-3 text-center min-w-[76px] bg-blue-50 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 font-black border-b border-zinc-300 dark:border-zinc-700">
                  % Hadir
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="text-zinc-800 dark:text-zinc-200">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={summary.daysCount + 10}
                    className="py-12 text-center text-zinc-400 dark:text-zinc-500 border-b border-zinc-200 dark:border-zinc-800"
                  >
                    <Grid3X3 className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    <p className="font-bold text-zinc-700 dark:text-zinc-300">
                      Tidak ada karyawan yang sesuai filter
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const emp = row.employee;

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors group"
                    >
                      {/* Fixed Left # No Column */}
                      <td className="py-2 px-1.5 w-12 min-w-[48px] max-w-[48px] text-center font-mono text-zinc-400 sticky left-0 z-20 bg-white dark:bg-[#141923] group-hover:bg-blue-50 dark:group-hover:bg-[#182130] border-b border-r border-zinc-200 dark:border-zinc-800">
                        {idx + 1}
                      </td>

                      {/* Fixed Left Employee Name Column */}
                      <td className="py-2 px-3 min-w-[190px] max-w-[210px] sticky left-[48px] z-20 bg-white dark:bg-[#141923] group-hover:bg-blue-50 dark:group-hover:bg-[#182130] border-b border-r border-zinc-200 dark:border-zinc-800 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center text-[10px] shrink-0">
                            {emp.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <span
                              onClick={() => onSelectEmployee(emp)}
                              className="font-bold text-zinc-900 dark:text-white truncate block hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                              title="Klik untuk membuka rincian kalender karyawan"
                            >
                              {emp.name}
                            </span>
                            <span className="text-[10px] text-zinc-500 font-mono block truncate">
                              {emp.department} · {emp.office || 'Tekno'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 1 to 30/31 Day Cells */}
                      {row.days.map((cell) => (
                        <td
                          key={cell.day}
                          onClick={() => onSelectCell(cell, emp)}
                          className={`py-1.5 px-0.5 text-center w-8 min-w-[32px] max-w-[32px] border-b border-r border-zinc-200 dark:border-zinc-800/80 cursor-pointer transition-colors ${
                            cell.isWeekend
                              ? 'bg-zinc-100/60 dark:bg-zinc-900/60 hover:bg-zinc-200 dark:hover:bg-zinc-800'
                              : 'hover:bg-blue-100/70 dark:hover:bg-blue-900/40'
                          }`}
                          title={`${cell.dayName}, ${cell.dateStr}: Klik untuk rincian presensi`}
                        >
                          <div className="flex justify-center">
                            {renderCellBadge(cell)}
                          </div>
                        </td>
                      ))}

                      {/* Summary Metrics per Row */}
                      <td className="py-2 px-2 text-center font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalH}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-extrabold text-blue-900 dark:text-blue-300 bg-blue-100/50 dark:bg-blue-950/40 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalMasuk}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-indigo-700 dark:text-indigo-400 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalI || '-'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-orange-700 dark:text-orange-400 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalC || '-'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-rose-700 dark:text-rose-400 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalS || '-'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-red-700 dark:text-red-400 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalA || '-'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-bold text-zinc-900 dark:text-zinc-100 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalWorkHours}h
                      </td>
                      <td className="py-2 px-3 text-center bg-blue-50/60 dark:bg-blue-950/30 border-b border-zinc-200 dark:border-zinc-800">
                        <span
                          className={`font-black font-mono text-xs px-2 py-0.5 rounded ${
                            row.attendancePercent >= 85
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : row.attendancePercent >= 60
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {row.attendancePercent}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Division Total Summary Footer Row */}
            <tfoot className="sticky bottom-0 z-20 bg-[#d4d9df] dark:bg-[#19212d] font-bold text-zinc-950 dark:text-white text-[11px]">
              <tr>
                <td className="py-3 px-1.5 w-12 min-w-[48px] max-w-[48px] text-center sticky left-0 z-30 bg-[#d4d9df] dark:bg-[#19212d] border-t-2 border-r border-zinc-400 dark:border-zinc-600 font-mono">
                  Σ
                </td>
                <td className="py-3 px-3 min-w-[190px] max-w-[210px] sticky left-[48px] z-30 bg-[#d4d9df] dark:bg-[#19212d] border-t-2 border-r border-zinc-400 dark:border-zinc-600 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] font-extrabold uppercase tracking-wider">
                  TOTAL / RATA-RATA DIVISI
                </td>
                {summary.matrixRows[0]?.days.map((d) => {
                  const dayTotalPresent = summary.matrixRows.filter(
                    (r) => r.days[d.day - 1]?.statusCode === 'H'
                  ).length;

                  return (
                    <td
                      key={`total-day-${d.day}`}
                      className={`py-3 px-0.5 text-center w-8 min-w-[32px] max-w-[32px] font-mono text-[10px] border-t-2 border-r border-zinc-400 dark:border-zinc-600 shrink-0 ${
                        d.isWeekend ? 'bg-zinc-300/90 dark:bg-zinc-800 text-zinc-500' : 'text-blue-900 dark:text-blue-300 font-bold'
                      }`}
                    >
                      {d.isWeekend ? (dayTotalPresent > 0 ? dayTotalPresent : 'X') : dayTotalPresent}
                    </td>
                  );
                })}

                <td className="py-3 px-2 text-center font-mono font-black text-emerald-800 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/80 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalH}
                </td>
                <td className="py-3 px-2 text-center font-mono font-black text-blue-900 dark:text-blue-200 bg-blue-200/80 dark:bg-blue-900/80 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalMasuk}
                </td>
                <td className="py-3 px-2 text-center font-mono text-indigo-800 dark:text-indigo-300 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalI}
                </td>
                <td className="py-3 px-2 text-center font-mono text-orange-800 dark:text-orange-300 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalC}
                </td>
                <td className="py-3 px-2 text-center font-mono text-rose-800 dark:text-rose-300 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalS}
                </td>
                <td className="py-3 px-2 text-center font-mono text-red-800 dark:text-red-300 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalA}
                </td>
                <td className="py-3 px-2 text-center font-mono font-black border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalWorkHours}h
                </td>
                <td className="py-3 px-3 text-center bg-blue-600 text-white font-black font-mono border-t-2 border-zinc-400 dark:border-zinc-600">
                  {summary.avgAttendancePercent}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Legend Footer */}
        <div className="p-3.5 bg-zinc-50 dark:bg-[#10141d] border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-400">
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap text-[11px] font-mono">
            <span className="font-bold text-zinc-700 dark:text-zinc-300 font-sans">Keterangan:</span>
            <span className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-[10px] border border-emerald-300">H</span>
              Hadir WFO
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded bg-indigo-100 text-indigo-800 font-bold flex items-center justify-center text-[10px] border border-indigo-300">I</span>
              Izin
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded bg-orange-100 text-orange-800 font-bold flex items-center justify-center text-[10px] border border-orange-300">C</span>
              Cuti
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded bg-rose-100 text-rose-800 font-bold flex items-center justify-center text-[10px] border border-rose-300">S</span>
              Sakit
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded bg-red-200 text-red-900 font-bold flex items-center justify-center text-[10px] border border-red-400">A</span>
              Alpa
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded bg-zinc-200 text-zinc-600 font-medium flex items-center justify-center text-[10px] border border-zinc-300">X</span>
              Libur Akhir Pekan
            </span>
          </div>

          <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
            💡 Klik sel tanggal untuk melihat rincian presensi & jam masuk harian
          </span>
        </div>
      </div>
    </div>
  );
};
