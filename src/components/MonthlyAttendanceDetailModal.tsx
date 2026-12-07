import React, { useState, useMemo } from 'react';
import {
  X,
  Calendar,
  CheckCircle,
  AlertTriangle,
  Download,
  Building,
  ChevronLeft,
  ChevronRight,
  MapPin,
  List,
  CalendarDays,
  CheckCircle2,
  Users,
  Search,
  Filter,
  Eye,
  FileSpreadsheet,
  Printer,
  ChevronDown
} from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, Employee } from '../types';
import { PERIOD_MONTHS, formatIndonesianDate, getIndonesianMonthYear } from '../utils/dateUtils';

interface MonthlyAttendanceDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMonth: string;
  onSelectMonth: (monthKey: string) => void;
  records: AttendanceRecord[];
  employees: Employee[];
  onSelectEmployee: (emp: Employee) => void;
  onOpenPrintReport?: () => void;
}

export const MonthlyAttendanceDetailModal: React.FC<MonthlyAttendanceDetailModalProps> = ({
  isOpen,
  onClose,
  selectedMonth,
  onSelectMonth,
  records,
  employees,
  onSelectEmployee,
  onOpenPrintReport,
}) => {
  // Active Tab: 'records' (Daily detail logs) or 'summary' (Summary per employee)
  const [activeTab, setActiveTab] = useState<'records' | 'summary'>('records');

  // Filters for detailed records
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [officeFilter, setOfficeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');

  // Pagination for records table
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  if (!isOpen) return null;

  const currentMonthObj = PERIOD_MONTHS.find((m) => m.key === selectedMonth) || {
    key: selectedMonth,
    label: getIndonesianMonthYear(`${selectedMonth}-01`),
  };

  // Filter records for this selected month
  const monthRecords = records.filter((r) => r.date.startsWith(selectedMonth));

  // Calculate working days & attendance rates for this month
  const recordedDates = Array.from(new Set(monthRecords.map((r) => r.date))).sort();
  const recordedWeekdays = recordedDates.filter((d) => {
    const dow = new Date(`${d}T00:00:00`).getDay();
    return dow !== 0 && dow !== 6;
  });
  const [sYearStr, sMonthStr] = selectedMonth.split('-');
  const sYear = parseInt(sYearStr, 10) || 2026;
  const sMonth = parseInt(sMonthStr, 10) || 4;
  const daysInMonth = new Date(sYear, sMonth, 0).getDate();

  let defaultWeekdays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const day = new Date(sYear, sMonth - 1, d).getDay();
    if (day !== 0 && day !== 6) defaultWeekdays++;
  }
  const effectiveWorkdays = recordedWeekdays.length > 0 ? recordedWeekdays.length : defaultWeekdays;

  // Month KPI stats
  const presentRecords = monthRecords.filter(
    (r) => r.status === 'tepat_waktu'
  );
  const totalWorkHours = monthRecords.reduce((acc, curr) => acc + (curr.workHours || 0), 0);
  const totalExpectedManDays = employees.length * effectiveWorkdays;
  const attendanceRatePct =
    totalExpectedManDays > 0
      ? Math.min(100, Math.round((presentRecords.length / totalExpectedManDays) * 1000) / 10)
      : 0;

  // Departments & Offices list
  const departments = Array.from(new Set(employees.map((e) => e.department))).sort();
  const offices = Array.from(new Set(employees.map((e) => e.office || 'Tekno'))).sort();

  // Filtered attendance records
  const filteredRecords = monthRecords
    .filter((r) => {
      // Search
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesName = r.employeeName.toLowerCase().includes(term);
        const matchesNip = r.employeeNip ? r.employeeNip.toLowerCase().includes(term) : false;
        const matchesDept = r.department.toLowerCase().includes(term);
        if (!matchesName && !matchesNip && !matchesDept) return false;
      }
      // Department
      if (deptFilter !== 'all' && r.department !== deptFilter) return false;
      // Office
      if (officeFilter !== 'all' && (r.office || 'Tekno') !== officeFilter) return false;
      // Status
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      // Date
      if (dateFilter !== 'all' && r.date !== dateFilter) return false;

      return true;
    })
    .sort((a, b) => {
      // Sort by date desc, then by employee name
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return a.employeeName.localeCompare(b.employeeName);
    });

  // Pagination slice
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const validPage = Math.min(currentPage, totalPages);
  const paginatedRecords = filteredRecords.slice((validPage - 1) * pageSize, validPage * pageSize);

  // Per-employee monthly summary stats
  const employeeSummaries = employees
    .map((emp) => {
      const empMonthRecords = monthRecords.filter((r) => r.employeeId === emp.id);
      const empPresent = empMonthRecords.filter(
        (r) => r.status === 'tepat_waktu'
      );
      const empWorkHours = empMonthRecords.reduce((sum, r) => sum + (r.workHours || 0), 0);
      const empRate =
        effectiveWorkdays > 0
          ? Math.min(100, Math.round((empPresent.length / effectiveWorkdays) * 100))
          : 0;

      return {
        employee: emp,
        totalPresent: empPresent.length,
        totalWorkHours: Math.round(empWorkHours * 10) / 10,
        attendanceRate: empRate,
      };
    })
    .filter((item) => {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesName = item.employee.name.toLowerCase().includes(term);
        const matchesNip = item.employee.nip ? item.employee.nip.toLowerCase().includes(term) : false;
        const matchesDept = item.employee.department.toLowerCase().includes(term);
        if (!matchesName && !matchesNip && !matchesDept) return false;
      }
      if (deptFilter !== 'all' && item.employee.department !== deptFilter) return false;
      if (officeFilter !== 'all' && (item.employee.office || 'Tekno') !== officeFilter) return false;
      return true;
    })
    .sort((a, b) => b.totalPresent - a.totalPresent);

  // Export filtered records to CSV
  const handleExportCSV = () => {
    const headers = [
      'ID Presensi',
      'NIK',
      'Nama Karyawan',
      'Departemen',
      'Kantor',
      'Tanggal',
      'Hari',
      'Jam Masuk',
      'Jam Pulang',
      'Durasi Kerja (Jam)',
      'Status Presensi',
      'Tipe Kerja',
      'Lokasi Presensi',
      'Catatan',
    ];

    const rows = filteredRecords.map((r) => [
      r.id,
      r.employeeNip || '',
      `"${r.employeeName}"`,
      `"${r.department}"`,
      `"${r.office || 'Tekno'}"`,
      r.date,
      r.dayName,
      r.checkInTime || '-',
      r.checkOutTime || '-',
      r.workHours || 0,
      r.status === 'tepat_waktu' ? 'Hadir WFO' : r.status,
      r.workType || 'WFO',
      `"${r.location?.address || 'Kantor Pusat Tekno'}"`,
      `"${r.notes || ''}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Detail_Presensi_Karyawan_${selectedMonth}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: AttendanceStatus) => {
    switch (status) {
      case 'tepat_waktu':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle className="w-3 h-3 text-emerald-600" />
            Hadir WFO
          </span>
        );
      case 'cuti':
      case 'sakit':
      case 'izin':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
            <AlertTriangle className="w-3 h-3 text-indigo-600" />
            {status}
          </span>
        );
      case 'alpha':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertTriangle className="w-3 h-3 text-rose-600" />
            Alpha
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
            -
          </span>
        );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-monthly-detail-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 text-white px-5 sm:px-6 py-4 flex items-center justify-between shadow-xs shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shadow-inner">
              <CalendarDays className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="modal-monthly-detail-title" className="text-base sm:text-lg font-bold">
                  Detail Data Kehadiran Karyawan
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white text-blue-800 shadow-2xs">
                  {currentMonthObj.label}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-500/40 text-blue-100 border border-white/20">
                  100% WFO
                </span>
              </div>
              <p className="text-xs text-blue-100 mt-0.5">
                Rincian lengkap presensi biometrik karyawan dengan jam masuk, jam pulang, durasi kerja, dan status kehadiran.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-lg border border-white/20 transition-colors cursor-pointer"
              title="Ekspor CSV Data Bulan Ini"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="Tutup Detail Kehadiran"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Month Selector Pills Row inside Modal */}
        <div className="px-5 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              Pilih Periode Bulan (April 2026 – Maret 2027):
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              Total {monthRecords.length} catatan presensi di bulan {currentMonthObj.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {PERIOD_MONTHS.map((pm) => {
              const isSelected = selectedMonth === pm.key;
              const recordsCountForMonth = records.filter((r) => r.date.startsWith(pm.key)).length;
              return (
                <button
                  key={pm.key}
                  type="button"
                  onClick={() => {
                    onSelectMonth(pm.key);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-blue-600 text-white font-semibold shadow-xs ring-2 ring-blue-400/40'
                      : 'bg-white hover:bg-slate-200/70 text-slate-700 border border-slate-200'
                  }`}
                >
                  <span>{pm.label}</span>
                  {recordsCountForMonth > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {recordsCountForMonth}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Modal Body with Scroll */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Month KPI Summary Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-3">
              <span className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider block">
                Rata-rata Kehadiran
              </span>
              <p className="text-xl font-black text-blue-900 mt-1">{attendanceRatePct}%</p>
              <span className="text-[10px] text-blue-600 mt-0.5 block">
                {presentRecords.length} / {totalExpectedManDays} Mandays
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                Total Hadir (WFO)
              </span>
              <p className="text-xl font-black text-slate-900 mt-1">{presentRecords.length}</p>
              <span className="text-[10px] text-emerald-600 font-medium mt-0.5 block">
                100% Presensi Kantor
              </span>
            </div>

            <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-3">
              <span className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wider block">
                Izin & Cuti
              </span>
              <p className="text-xl font-black text-indigo-900 mt-1">
                {monthRecords.filter((r) => r.status === 'cuti' || r.status === 'sakit' || r.status === 'izin').length}
              </p>
              <span className="text-[10px] text-indigo-700 font-medium mt-0.5 block">
                Total izin, cuti & sakit
              </span>
            </div>

            <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-3">
              <span className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wider block">
                Total Jam Kerja
              </span>
              <p className="text-xl font-black text-indigo-900 mt-1">
                {Math.round(totalWorkHours * 10) / 10} <span className="text-xs font-normal">Jam</span>
              </p>
              <span className="text-[10px] text-indigo-600 mt-0.5 block">
                ~{presentRecords.length > 0 ? (totalWorkHours / presentRecords.length).toFixed(1) : 0} Jam/Hadir
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                Karyawan & Hari Kerja
              </span>
              <p className="text-xl font-black text-slate-900 mt-1">{employees.length} <span className="text-xs font-normal">Staf</span></p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                {effectiveWorkdays} Hari Kerja Efektif
              </span>
            </div>
          </div>

          {/* View Mode Toggle: Log Detail Harian vs Rekapitulasi Per Karyawan */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setActiveTab('records')}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'records'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Rincian Log Presensi Harian ({filteredRecords.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'summary'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Rekapitulasi Per Karyawan ({employees.length})</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">
                Menampilkan data untuk: <strong className="text-slate-800">{currentMonthObj.label}</strong>
              </span>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Cari nama karyawan / NIK..."
                  className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Department */}
              <div>
                <select
                  value={deptFilter}
                  onChange={(e) => {
                    setDeptFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">Semua Departemen</option>
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              {/* Office */}
              <div>
                <select
                  value={officeFilter}
                  onChange={(e) => {
                    setOfficeFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">Semua Kantor</option>
                  {offices.map((off) => (
                    <option key={off} value={off}>
                      Kantor {off}
                    </option>
                  ))}
                </select>
              </div>

              {/* Status Filter (only active on records tab) */}
              <div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  disabled={activeTab === 'summary'}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  <option value="all">Semua Status Presensi</option>
                  <option value="tepat_waktu">Hadir WFO</option>
                  <option value="cuti">Cuti</option>
                  <option value="sakit">Sakit</option>
                  <option value="izin">Izin</option>
                </select>
              </div>

              {/* Date Filter (only on records tab) */}
              <div>
                <select
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  disabled={activeTab === 'summary'}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  <option value="all">Semua Tanggal ({recordedDates.length} Hari Kerja)</option>
                  {recordedDates.map((dateStr) => (
                    <option key={dateStr} value={dateStr}>
                      {formatIndonesianDate(dateStr)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(searchTerm || deptFilter !== 'all' || officeFilter !== 'all' || statusFilter !== 'all' || dateFilter !== 'all') && (
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-slate-500">
                  Filter aktif: Menampilkan {activeTab === 'records' ? filteredRecords.length : employeeSummaries.length} hasil
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setDeptFilter('all');
                    setOfficeFilter('all');
                    setStatusFilter('all');
                    setDateFilter('all');
                    setCurrentPage(1);
                  }}
                  className="text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>
            )}
          </div>

          {/* TAB 1: Rincian Log Presensi Harian */}
          {activeTab === 'records' && (
            <div className="space-y-3">
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/80 text-slate-700 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-3 w-12 text-center">No</th>
                        <th className="py-3 px-3">Hari & Tanggal</th>
                        <th className="py-3 px-3">Nama Karyawan</th>
                        <th className="py-3 px-3">Departemen & Kantor</th>
                        <th className="py-3 px-3 text-center">Jam Masuk</th>
                        <th className="py-3 px-3 text-center">Jam Pulang</th>
                        <th className="py-3 px-3 text-center">Total Jam</th>
                        <th className="py-3 px-3">Status Kehadiran</th>
                        <th className="py-3 px-3">Lokasi / Keterangan</th>
                        <th className="py-3 px-3 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {paginatedRecords.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-12 text-center text-slate-400">
                            <CalendarDays className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                            <p className="font-semibold text-slate-600">Tidak ada catatan presensi</p>
                            <p className="text-xs text-slate-400 mt-1">
                              {monthRecords.length === 0
                                ? `Belum ada data absensi untuk bulan ${currentMonthObj.label}.`
                                : 'Tidak ada data yang sesuai dengan filter pencarian.'}
                            </p>
                          </td>
                        </tr>
                      ) : (
                        paginatedRecords.map((record, idx) => {
                          const rowNum = (validPage - 1) * pageSize + idx + 1;
                          const emp = employees.find((e) => e.id === record.employeeId);

                          return (
                            <tr key={record.id} className="hover:bg-blue-50/40 transition-colors">
                              <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-xs">
                                {rowNum}
                              </td>

                              {/* Tanggal */}
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="font-semibold text-slate-900 block">
                                  {formatIndonesianDate(record.date)}
                                </span>
                                <span className="text-[11px] text-slate-500 font-mono">
                                  {record.date}
                                </span>
                              </td>

                              {/* Karyawan */}
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2.5">
                                  {emp?.avatar ? (
                                    <img
                                      src={emp.avatar}
                                      alt={record.employeeName}
                                      className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs shrink-0">
                                      {record.employeeName.charAt(0)}
                                    </div>
                                  )}
                                  <div>
                                    <span className="font-semibold text-slate-900 block hover:text-blue-600 cursor-pointer"
                                      onClick={() => emp && onSelectEmployee(emp)}
                                    >
                                      {record.employeeName}
                                    </span>
                                    {record.employeeNip && (
                                      <span className="text-[10px] text-slate-500 font-mono">
                                        NIK: {record.employeeNip}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* Dept & Kantor */}
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="font-medium text-slate-800 block">
                                  {record.department}
                                </span>
                                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                                  <Building className="w-3 h-3 text-slate-400" />
                                  Kantor {record.office || 'Tekno'}
                                </span>
                              </td>

                              {/* Jam Masuk */}
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                {record.checkInTime ? (
                                  <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-emerald-100/70 text-emerald-900">
                                    {record.checkInTime.substring(0, 5)} WIB
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>

                              {/* Jam Pulang */}
                              <td className="py-2.5 px-3 text-center whitespace-nowrap font-mono text-xs text-slate-700">
                                {record.checkOutTime ? `${record.checkOutTime.substring(0, 5)} WIB` : '-'}
                              </td>

                              {/* Total Jam */}
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                <span className="font-bold font-mono text-slate-900 text-xs">
                                  {record.workHours > 0 ? `${record.workHours} Jam` : '-'}
                                </span>
                              </td>

                              {/* Status */}
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {getStatusBadge(record.status)}
                              </td>

                              {/* Keterangan */}
                              <td className="py-2.5 px-3 text-xs text-slate-600 max-w-[220px] truncate" title={record.notes}>
                                <div className="flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span className="truncate">{record.notes || `Presensi WFO Kantor ${record.office || 'Tekno'}`}</span>
                                </div>
                              </td>

                              {/* Action */}
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                {emp && (
                                  <button
                                    type="button"
                                    onClick={() => onSelectEmployee(emp)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors cursor-pointer"
                                    title="Lihat Kalender Rincian Karyawan Ini"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Kalender</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                {filteredRecords.length > pageSize && (
                  <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
                    <div>
                      Menampilkan <span className="font-bold text-slate-800">{(validPage - 1) * pageSize + 1}</span> –{' '}
                      <span className="font-bold text-slate-800">
                        {Math.min(validPage * pageSize, filteredRecords.length)}
                      </span>{' '}
                      dari <span className="font-bold text-slate-800">{filteredRecords.length}</span> catatan
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={validPage === 1}
                        className="px-2.5 py-1 border border-slate-300 rounded-md bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <span className="px-2 font-medium">
                        Halaman {validPage} dari {totalPages}
                      </span>

                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={validPage === totalPages}
                        className="px-2.5 py-1 border border-slate-300 rounded-md bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Rekapitulasi Presensi Per Karyawan */}
          {activeTab === 'summary' && (
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100/80 text-slate-700 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3 px-3 w-12 text-center">No</th>
                      <th className="py-3 px-3">Nama Karyawan</th>
                      <th className="py-3 px-3">Departemen</th>
                      <th className="py-3 px-3">Kantor</th>
                      <th className="py-3 px-3 text-center">Hadir (WFO)</th>
                      <th className="py-3 px-3 text-center">Total Jam</th>
                      <th className="py-3 px-3 text-center">% Kehadiran</th>
                      <th className="py-3 px-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {employeeSummaries.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-slate-400">
                          <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                          <p className="font-semibold text-slate-600">Tidak ada karyawan yang sesuai filter</p>
                        </td>
                      </tr>
                    ) : (
                      employeeSummaries.map((item, idx) => {
                        const { employee: emp } = item;
                        return (
                          <tr key={emp.id} className="hover:bg-blue-50/40 transition-colors">
                            <td className="py-3 px-3 text-center font-mono text-slate-400 text-xs">
                              {idx + 1}
                            </td>

                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2.5">
                                {emp.avatar ? (
                                  <img
                                    src={emp.avatar}
                                    alt={emp.name}
                                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs shrink-0">
                                    {emp.name.charAt(0)}
                                  </div>
                                )}
                                <div>
                                  <span
                                    className="font-bold text-slate-900 block hover:text-blue-600 cursor-pointer"
                                    onClick={() => onSelectEmployee(emp)}
                                  >
                                    {emp.name}
                                  </span>
                                  <span className="text-[11px] text-slate-500">
                                    {emp.role} {emp.nip && `• NIK: ${emp.nip}`}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-800">
                              {emp.department}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                              Kantor {emp.office || 'Tekno'}
                            </td>

                            <td className="py-3 px-3 text-center font-mono font-bold text-slate-900">
                              {item.totalPresent} / {effectiveWorkdays} Hari
                            </td>

                            <td className="py-3 px-3 text-center font-mono font-bold text-slate-900">
                              {item.totalWorkHours} Jam
                            </td>

                            <td className="py-3 px-3 text-center">
                              <div className="flex flex-col items-center">
                                <span className={`font-black text-xs ${
                                  item.attendanceRate >= 80 ? 'text-emerald-700' : item.attendanceRate >= 50 ? 'text-blue-700' : 'text-amber-700'
                                }`}>
                                  {item.attendanceRate}%
                                </span>
                                <div className="w-16 bg-slate-100 rounded-full h-1.5 mt-1 overflow-hidden">
                                  <div
                                    className={`h-full ${
                                      item.attendanceRate >= 80 ? 'bg-emerald-500' : item.attendanceRate >= 50 ? 'bg-blue-500' : 'bg-amber-500'
                                    }`}
                                    style={{ width: `${item.attendanceRate}%` }}
                                  />
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onSelectEmployee(emp)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
                              >
                                <Calendar className="w-3.5 h-3.5" />
                                <span>Rincian Kalender</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>
              Presensi 100% WFO di Kantor Tekno, Semarang, dan Surabaya. Kebijakan jam kerja 08:30 – 17:00 WIB.
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-600" />
              <span>Ekspor CSV</span>
            </button>

            {onOpenPrintReport && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPrintReport();
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Laporan</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-200/80 hover:bg-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
