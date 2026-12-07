import React, { useState, useMemo } from 'react';
import {
  ClipboardList,
  Search,
  Filter,
  ArrowUpDown,
  Download,
  Printer,
  Calendar,
  Building,
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  Lock
} from 'lucide-react';
import { Employee, AttendanceRecord } from '../types';
import { MonthlySummaryReport, EmployeeMatrixRow } from '../utils/matrixUtils';
import { isLockedMonth } from '../utils/attendanceLockUtils';

interface MonthlyRecapTableProps {
  summary: MonthlySummaryReport;
  onSelectEmployee: (emp: Employee) => void;
  onDownloadCsv: () => void;
  onOpenPrint: () => void;
}

export const MonthlyRecapTable: React.FC<MonthlyRecapTableProps> = ({
  summary,
  onSelectEmployee,
  onDownloadCsv,
  onOpenPrint,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [sortField, setSortField] = useState<keyof EmployeeMatrixRow | 'name'>('attendancePercent');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Unique departments for filter
  const departments = useMemo(() => {
    return Array.from(new Set(summary.matrixRows.map((r) => r.employee.department))).sort();
  }, [summary.matrixRows]);

  // Handle Sort
  const handleSort = (field: keyof EmployeeMatrixRow | 'name') => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Filtered & Sorted Rows
  const sortedRows = useMemo(() => {
    let rows = summary.matrixRows.filter((row) => {
      // Search
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesName = row.employee.name.toLowerCase().includes(term);
        const matchesRole = row.employee.role.toLowerCase().includes(term);
        const matchesDept = row.employee.department.toLowerCase().includes(term);
        if (!matchesName && !matchesRole && !matchesDept) return false;
      }

      // Department
      if (deptFilter !== 'all' && row.employee.department !== deptFilter) return false;

      // Attendance Level
      if (attendanceFilter === 'high' && row.attendancePercent < 85) return false;
      if (attendanceFilter === 'medium' && (row.attendancePercent < 70 || row.attendancePercent >= 85)) return false;
      if (attendanceFilter === 'low' && row.attendancePercent >= 70) return false;

      return true;
    });

    // Sort
    rows.sort((a, b) => {
      let valA: any;
      let valB: any;

      if (sortField === 'name') {
        valA = a.employee.name.toLowerCase();
        valB = b.employee.name.toLowerCase();
        return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      } else {
        valA = (a as any)[sortField] || 0;
        valB = (b as any)[sortField] || 0;
        return sortDirection === 'asc' ? valA - valB : valB - valA;
      }
    });

    return rows;
  }, [summary.matrixRows, searchTerm, deptFilter, attendanceFilter, sortField, sortDirection]);

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="p-1.5 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-lg">
                <ClipboardList className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                Rekapitulasi Presensi Karyawan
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
                {summary.employeeCount} Karyawan · {summary.workdaysCount} Hari Kerja
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Akumulasi data kehadiran, jam kerja, izin, cuti, dan persentase absensi bulanan seluruh staf PT Titus Tekform Indonesia.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors shadow-2xs cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={onOpenPrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama karyawan..."
              className="w-full pl-9 pr-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Semua Departemen</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={attendanceFilter}
              onChange={(e) => setAttendanceFilter(e.target.value as any)}
              className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Semua Tingkat Kehadiran</option>
              <option value="high">Sangat Baik (≥ 85%)</option>
              <option value="medium">Cukup (70% - 84%)</option>
              <option value="low">Perlu Perhatian (&lt; 70%)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs transition-colors">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-xs border-separate border-spacing-0 min-w-[1000px]">
            <thead className="bg-[#d4d9df] dark:bg-[#19212d] text-zinc-800 dark:text-zinc-100 font-bold text-[11px] uppercase tracking-wider sticky top-0 z-20">
              <tr>
                <th className="py-3 px-1.5 w-12 min-w-[48px] max-w-[48px] text-center sticky left-0 z-30 bg-[#d4d9df] dark:bg-[#19212d] border-b border-r border-zinc-300 dark:border-zinc-700 font-mono">
                  #
                </th>
                <th
                  onClick={() => handleSort('name')}
                  className="py-3 px-3 min-w-[200px] max-w-[230px] sticky left-[48px] z-30 bg-[#d4d9df] dark:bg-[#19212d] border-b border-r border-zinc-300 dark:border-zinc-700 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] cursor-pointer hover:bg-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Nama Karyawan</span>
                    <ArrowUpDown className="w-3 h-3 text-zinc-500" />
                  </div>
                </th>
                <th className="py-3 px-3 min-w-[120px] border-b border-r border-zinc-300 dark:border-zinc-700 whitespace-nowrap">
                  Departemen
                </th>
                <th className="py-3 px-3 min-w-[100px] border-b border-r border-zinc-300 dark:border-zinc-700 whitespace-nowrap">
                  Kantor
                </th>
                <th
                  onClick={() => handleSort('totalH')}
                  className="py-3 px-2 text-center min-w-[50px] cursor-pointer hover:bg-zinc-300 dark:hover:bg-zinc-800 border-b border-r border-zinc-300 dark:border-zinc-700"
                >
                  Hadir (H)
                </th>
                <th
                  onClick={() => handleSort('totalMasuk')}
                  className="py-3 px-2.5 text-center min-w-[65px] font-black cursor-pointer hover:bg-zinc-300 dark:hover:bg-zinc-800 bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-300 border-b border-r border-zinc-300 dark:border-zinc-700"
                >
                  Total Masuk
                </th>
                <th className="py-3 px-2 text-center min-w-[45px] border-b border-r border-zinc-300 dark:border-zinc-700">
                  Izin (I)
                </th>
                <th className="py-3 px-2 text-center min-w-[45px] border-b border-r border-zinc-300 dark:border-zinc-700">
                  Cuti (C)
                </th>
                <th className="py-3 px-2 text-center min-w-[45px] border-b border-r border-zinc-300 dark:border-zinc-700">
                  Sakit (S)
                </th>
                <th className="py-3 px-2 text-center min-w-[45px] border-b border-r border-zinc-300 dark:border-zinc-700">
                  Alpa (A)
                </th>
                <th
                  onClick={() => handleSort('totalWorkHours')}
                  className="py-3 px-3 text-center min-w-[70px] cursor-pointer hover:bg-zinc-300 dark:hover:bg-zinc-800 border-b border-r border-zinc-300 dark:border-zinc-700"
                >
                  Total Jam
                </th>
                <th
                  onClick={() => handleSort('attendancePercent')}
                  className="py-3 px-3 text-center min-w-[85px] cursor-pointer hover:bg-zinc-300 dark:hover:bg-zinc-800 bg-blue-100/70 dark:bg-blue-950/80 text-blue-900 dark:text-blue-200 border-b border-r border-zinc-300 dark:border-zinc-700"
                >
                  % Kehadiran
                </th>
                <th className="py-3 px-3 text-center min-w-[90px] border-b border-zinc-300 dark:border-zinc-700">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="text-zinc-800 dark:text-zinc-200">
              {sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                    Tidak ada karyawan yang sesuai filter
                  </td>
                </tr>
              ) : (
                sortedRows.map((row, idx) => {
                  const emp = row.employee;

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors group"
                    >
                      <td className="py-3 px-1.5 w-12 min-w-[48px] max-w-[48px] text-center font-mono text-zinc-400 sticky left-0 z-20 bg-white dark:bg-[#141923] group-hover:bg-blue-50 dark:group-hover:bg-[#182130] border-b border-r border-zinc-200 dark:border-zinc-800">
                        {idx + 1}
                      </td>

                      <td className="py-3 px-3 min-w-[200px] max-w-[230px] sticky left-[48px] z-20 bg-white dark:bg-[#141923] group-hover:bg-blue-50 dark:group-hover:bg-[#182130] border-b border-r border-zinc-200 dark:border-zinc-800 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center text-xs shrink-0">
                            {emp.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <span
                              onClick={() => onSelectEmployee(emp)}
                              className="font-bold text-zinc-900 dark:text-white block hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer truncate"
                            >
                              {emp.name}
                            </span>
                            <span className="text-[11px] text-zinc-500 font-mono block truncate">
                              {emp.role} {emp.nip ? `• NIK: ${emp.nip}` : ''}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-medium text-zinc-800 dark:text-zinc-300 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {emp.department}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-zinc-600 dark:text-zinc-400 font-mono border-b border-r border-zinc-200 dark:border-zinc-800">
                        Kantor {emp.office || 'Tekno'}
                      </td>

                      <td className="py-3 px-2 text-center font-mono font-bold text-emerald-700 dark:text-emerald-400 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalH}
                      </td>

                      <td className="py-3 px-2.5 text-center font-mono font-black text-blue-900 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/40 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalMasuk}
                      </td>

                      <td className="py-3 px-2 text-center font-mono text-indigo-700 dark:text-indigo-400 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalI || '-'}
                      </td>

                      <td className="py-3 px-2 text-center font-mono text-orange-700 dark:text-orange-400 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalC || '-'}
                      </td>

                      <td className="py-3 px-2 text-center font-mono text-rose-700 dark:text-rose-400 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalS || '-'}
                      </td>

                      <td className="py-3 px-2 text-center font-mono text-red-700 dark:text-red-400 border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalA || '-'}
                      </td>

                      <td className="py-3 px-3 text-center font-mono font-bold border-b border-r border-zinc-200 dark:border-zinc-800">
                        {row.totalWorkHours} Jam
                      </td>

                      <td className="py-3 px-3 text-center bg-blue-50/50 dark:bg-blue-950/20 border-b border-r border-zinc-200 dark:border-zinc-800">
                        <div className="flex flex-col items-center">
                          <span
                            className={`font-black font-mono text-xs ${
                              row.attendancePercent >= 85
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : row.attendancePercent >= 70
                                ? 'text-blue-700 dark:text-blue-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {row.attendancePercent}%
                          </span>
                          <div className="w-16 bg-zinc-200 dark:bg-zinc-700 rounded-full h-1.5 mt-1 overflow-hidden">
                            <div
                              className={`h-full ${
                                row.attendancePercent >= 85
                                  ? 'bg-emerald-500'
                                  : row.attendancePercent >= 70
                                  ? 'bg-blue-500'
                                  : 'bg-amber-500'
                              }`}
                              style={{ width: `${row.attendancePercent}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap border-b border-zinc-200 dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={() => onSelectEmployee(emp)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Kalender</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Division Total Row */}
            <tfoot className="bg-[#d4d9df] dark:bg-[#19212d] font-bold text-zinc-950 dark:text-white text-[11px] sticky bottom-0 z-20">
              <tr>
                <td className="py-3.5 px-1.5 w-12 min-w-[48px] max-w-[48px] text-center font-mono sticky left-0 z-30 bg-[#d4d9df] dark:bg-[#19212d] border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  Σ
                </td>
                <td className="py-3.5 px-3 min-w-[200px] max-w-[230px] font-extrabold uppercase tracking-wider sticky left-[48px] z-30 bg-[#d4d9df] dark:bg-[#19212d] border-t-2 border-r border-zinc-400 dark:border-zinc-600 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] whitespace-nowrap">
                  TOTAL / RATA-RATA
                </td>
                <td colSpan={2} className="py-3.5 px-3 font-semibold text-zinc-600 dark:text-zinc-400 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  Seluruh Departemen & Kantor
                </td>
                <td className="py-3.5 px-2 text-center font-mono font-black text-emerald-800 dark:text-emerald-300 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalH}
                </td>
                <td className="py-3.5 px-2.5 text-center font-mono font-black text-blue-900 dark:text-blue-200 bg-blue-200/80 dark:bg-blue-900/80 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalMasuk}
                </td>
                <td className="py-3.5 px-2 text-center font-mono text-indigo-800 dark:text-indigo-300 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalI}
                </td>
                <td className="py-3.5 px-2 text-center font-mono text-orange-800 dark:text-orange-300 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalC}
                </td>
                <td className="py-3.5 px-2 text-center font-mono text-rose-800 dark:text-rose-300 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalS}
                </td>
                <td className="py-3.5 px-2 text-center font-mono text-red-800 dark:text-red-300 border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalA}
                </td>
                <td className="py-3.5 px-3 text-center font-mono font-black border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.totalWorkHours}h
                </td>
                <td className="py-3.5 px-3 text-center bg-blue-600 text-white font-black font-mono border-t-2 border-r border-zinc-400 dark:border-zinc-600">
                  {summary.avgAttendancePercent}%
                </td>
                <td className="border-t-2 border-zinc-400 dark:border-zinc-600"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
