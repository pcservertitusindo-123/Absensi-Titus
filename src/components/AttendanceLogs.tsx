import React, { useState } from 'react';
import { 
  Download, 
  Search, 
  Calendar, 
  Clock, 
  CheckCircle, 
  FileText,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  Building,
  Users,
  CalendarDays,
  List,
  TrendingUp,
  Percent,
  Eye
} from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, Employee } from '../types';
import { PERIOD_MONTHS } from '../utils/dateUtils';
import { EmployeeMonthlyDetailModal } from './EmployeeMonthlyDetailModal';
import { MonthlyAttendanceDetailModal } from './MonthlyAttendanceDetailModal';
import { AttendanceTrendChart } from './AttendanceTrendChart';

interface AttendanceLogsProps {
  records: AttendanceRecord[];
  employees: Employee[];
  onDeleteRecord?: (id: string) => void;
  onOpenPrintReport: () => void;
}

export const AttendanceLogs: React.FC<AttendanceLogsProps> = ({
  records,
  employees,
  onOpenPrintReport,
}) => {
  // Active month filter (April 2026 – Maret 2027)
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-04');
  
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [officeFilter, setOfficeFilter] = useState<string>('all');

  // Interactive master-detail modal state (Per individual employee)
  const [selectedEmployeeForDetail, setSelectedEmployeeForDetail] = useState<Employee | null>(null);

  // Modal detail seluruh kehadiran karyawan untuk bulan yang dipilih
  const [isMonthlyDetailModalOpen, setIsMonthlyDetailModalOpen] = useState(false);
  
  // Inline accordion expansion state
  const [expandedEmployeeId, setExpandedEmployeeId] = useState<string | null>(null);
  const [accordionViewMode, setAccordionViewMode] = useState<'calendar' | 'table'>('calendar');

  // Unique departments and offices for filter
  const departments = Array.from(new Set(employees.map((e) => e.department)));
  const offices = Array.from(new Set(employees.map((e) => e.office || 'Tekno')));

  const currentMonthLabel = PERIOD_MONTHS.find((m) => m.key === selectedMonth)?.label || selectedMonth;

  // Filter records by selected month
  const monthRecords = records.filter((r) => r.date.startsWith(selectedMonth));

  // Determine working days count in the selected month
  const [sYearStr, sMonthStr] = selectedMonth.split('-');
  const sYear = parseInt(sYearStr, 10) || 2026;
  const sMonth = parseInt(sMonthStr, 10) || 4;
  const recordedDatesInMonth = Array.from(new Set(monthRecords.map((r) => r.date))).filter((d) => {
    const dow = new Date(`${d}T00:00:00`).getDay();
    return dow !== 0 && dow !== 6;
  });
  
  // Total weekdays (Senin-Jumat) as fallback
  const totalDaysInMonth = new Date(sYear, sMonth, 0).getDate();
  let defaultWeekdaysCount = 0;
  for (let d = 1; d <= totalDaysInMonth; d++) {
    const day = new Date(sYear, sMonth - 1, d).getDay();
    if (day !== 0 && day !== 6) defaultWeekdaysCount++;
  }
  const workdaysInSelectedMonth = recordedDatesInMonth.length > 0 ? recordedDatesInMonth.length : defaultWeekdaysCount;

  // Calculate monthly stats per employee for 'monthly_summary' view
  const employeeMonthlySummaries = employees
    .map((emp, index) => {
      const empRecords = monthRecords
        .filter((r) => r.employeeId === emp.id)
        .sort((a, b) => a.date.localeCompare(b.date));

      const presentRecords = empRecords.filter(
        (r) => r.status === 'tepat_waktu'
      );
      const leaveCount = empRecords.filter(
        (r) => r.status === 'cuti' || r.status === 'sakit' || r.status === 'izin'
      ).length;
      const totalWorkHours = empRecords.reduce((acc, curr) => acc + (curr.workHours || 0), 0);
      
      const attendanceRate = workdaysInSelectedMonth > 0
        ? Math.min(100, Math.round((presentRecords.length / workdaysInSelectedMonth) * 100))
        : 0;

      return {
        no: index + 1,
        employee: emp,
        id: emp.id,
        name: emp.name,
        department: emp.department,
        office: emp.office || 'Tekno',
        role: emp.role,
        presentDays: presentRecords.length,
        attendanceRate,
        leaveCount,
        totalWorkHours: Number(totalWorkHours.toFixed(1)),
        records: empRecords,
      };
    })
    .filter((emp) => {
      // Search Name, Department or Office
      const matchesSearch =
        emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.office.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDept = departmentFilter === 'all' || emp.department === departmentFilter;
      const matchesOffice = officeFilter === 'all' || emp.office === officeFilter;

      return matchesSearch && matchesDept && matchesOffice;
    });

  // Overall KPI statistics for the selected month
  const totalEmployees = employees.length;
  const totalPresentMonthly = employeeMonthlySummaries.reduce((acc, curr) => acc + curr.presentDays, 0);
  const totalPossibleAttendancesMonthly = totalEmployees * workdaysInSelectedMonth;
  const avgAttendancePercentageMonthly = totalPossibleAttendancesMonthly > 0
    ? Number(((totalPresentMonthly / totalPossibleAttendancesMonthly) * 100).toFixed(1))
    : 0;

  const totalWorkHoursMonthly = employeeMonthlySummaries.reduce((acc, curr) => acc + curr.totalWorkHours, 0);

  // CSV Export handler (Monthly Summary)
  const handleExportCSV = () => {
    const headers = [
      'No',
      'Nama Karyawan',
      'Jabatan',
      'Departemen',
      'Kantor Cabang',
      'Periode Bulan',
      'Hari Kerja Bulan Ini',
      'Hadir WFO (Hari)',
      'Tingkat Kehadiran (%)',
      'Cuti / Izin (Hari)',
      'Total Jam Kerja',
    ];

    const rows = employeeMonthlySummaries.map((emp, idx) => [
      idx + 1,
      `"${emp.name}"`,
      `"${emp.role}"`,
      `"${emp.department}"`,
      `"${emp.office}"`,
      `"${currentMonthLabel}"`,
      `"${workdaysInSelectedMonth}"`,
      `"${emp.presentDays}"`,
      `"${emp.attendanceRate}%"`,
      `"${emp.leaveCount}"`,
      `"${emp.totalWorkHours}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `rekap_presensi_${selectedMonth}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Status Badge Helper
  const getStatusBadge = (status: AttendanceStatus) => {
    switch (status) {
      case 'tepat_waktu':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle className="w-3 h-3 text-emerald-600" />
            Hadir WFO
          </span>
        );
      case 'cuti':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            Cuti Tahunan
          </span>
        );
      case 'sakit':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            Sakit
          </span>
        );
      case 'izin':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
            Izin Khusus
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Header, View Mode Switch & Export Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              <h3 className="text-base font-bold text-slate-900">
                Rekap & Laporan Presensi Per Bulan
              </h3>
              <span className="text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-full">
                {currentMonthLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Klik nama karyawan pada tabel untuk melihat <strong className="text-blue-700">rincian presensi harian</strong> lengkap dengan jam masuk, jam pulang, dan status kehadiran.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-600" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={onOpenPrintReport}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>

        {/* Periode Bulan Selector Pills (April 2026 - Maret 2027) - Bagian yang ditandai di screenshot */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5 bg-blue-50/30 -mx-5 px-5 py-3 rounded-b-none border-b border-blue-100/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-600" />
                Pilih Periode Bulan Laporan (April 2026 – Maret 2027):
              </span>
              <span className="text-[11px] font-semibold text-blue-700 bg-blue-100/70 border border-blue-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                <Eye className="w-3 h-3 text-blue-600" />
                Klik bulan untuk buka detail data kehadiran
              </span>
            </div>

            {/* Direct button to open detail data modal for active month */}
            <button
              type="button"
              onClick={() => setIsMonthlyDetailModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-blue-700 bg-white hover:bg-blue-600 hover:text-white border border-blue-300 rounded-lg transition-all cursor-pointer shadow-2xs self-start sm:self-auto shrink-0 group"
              title="Klik untuk membuka detail seluruh catatan kehadiran karyawan bulan ini"
            >
              <Eye className="w-3.5 h-3.5 text-blue-600 group-hover:text-white transition-colors" />
              <span>Detail Kehadiran {currentMonthLabel} ({monthRecords.length} Presensi) →</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {PERIOD_MONTHS.map((pm) => {
              const isSelected = selectedMonth === pm.key;
              const countForThisMonth = records.filter((r) => r.date.startsWith(pm.key)).length;

              return (
                <button
                  key={pm.key}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(pm.key);
                    setIsMonthlyDetailModalOpen(true);
                  }}
                  className={`group px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-400/50'
                      : 'bg-white hover:bg-blue-50 hover:text-blue-700 text-slate-700 border border-slate-200/80 shadow-2xs'
                  }`}
                  title={`Klik untuk melihat rincian detail data kehadiran seluruh karyawan bulan ${pm.label}`}
                >
                  <span>{pm.label}</span>
                  {isSelected ? (
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3 h-3 text-blue-200" />
                      {countForThisMonth > 0 && (
                        <span className="bg-white/20 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                          {countForThisMonth}
                        </span>
                      )}
                    </span>
                  ) : (
                    countForThisMonth > 0 && (
                      <span className="bg-blue-50 text-blue-700 text-[10px] px-1.5 py-0.2 rounded-full font-bold border border-blue-200">
                        {countForThisMonth}
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter controls row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama karyawan..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          {/* Filter Bulan Dropdown */}
          <div>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white font-medium"
            >
              {PERIOD_MONTHS.map((pm) => (
                <option key={pm.key} value={pm.key}>
                  {pm.label}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Departemen */}
          <div>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            >
              <option value="all">Semua Departemen</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Kantor Cabang */}
          <div>
            <select
              value={officeFilter}
              onChange={(e) => setOfficeFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white font-medium"
            >
              <option value="all">Semua Kantor</option>
              {offices.map((off) => (
                <option key={off} value={off}>
                  Kantor {off}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Kehadiran (Hanya WFO) */}
          <div>
            <div className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-700 flex items-center justify-between font-medium">
              <span>Kehadiran:</span>
              <span className="text-blue-700 font-semibold bg-blue-50 px-2 py-0.5 rounded border border-blue-200">100% WFO</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Matrix for Selected Month (4 Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Rata-rata Kehadiran Bulan Ini (Persentase) */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-600">Rata-rata Kehadiran</span>
            <div className="p-1 rounded bg-blue-50 text-blue-600">
              <Percent className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-blue-900">
            {avgAttendancePercentageMonthly}%
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px]">
            <span className="text-slate-400 font-mono">{totalPresentMonthly}/{totalPossibleAttendancesMonthly} WFO</span>
            <span className={`font-semibold px-1 rounded ${
              avgAttendancePercentageMonthly >= 95 
                ? 'bg-emerald-50 text-emerald-700' 
                : 'bg-blue-50 text-blue-700'
            }`}>
              {avgAttendancePercentageMonthly >= 95 ? 'Sangat Baik' : 'Baik'}
            </span>
          </div>
        </div>

        {/* Card 2: Total Hadir WFO */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Total Hadir (WFO)</span>
            <Building className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">
            {totalPresentMonthly}
            <span className="text-xs font-normal text-slate-500 ml-1">Hari</span>
          </div>
          <span className="text-[10px] text-blue-600 block mt-0.5 font-medium">100% presensi kantor</span>
        </div>

        {/* Card 5: Total Jam Kerja */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Total Jam Kerja</span>
            <Clock className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">
            {totalWorkHoursMonthly.toFixed(1)}
            <span className="text-xs font-normal text-slate-500 ml-1">Jam</span>
          </div>
          <span className="text-[10px] text-slate-400 block mt-0.5">
            Rata-rata {totalPresentMonthly > 0 ? (totalWorkHoursMonthly / totalPresentMonthly).toFixed(1) : 0} Jam/Hari
          </span>
        </div>

        {/* Card 6: Total Karyawan & Hari Kerja */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Karyawan & Hari Kerja</span>
            <Users className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">
            {employeeMonthlySummaries.length}
            <span className="text-xs font-normal text-slate-500 ml-1">Staf</span>
          </div>
          <span className="text-[10px] text-slate-400 block mt-0.5 font-mono">
            {workdaysInSelectedMonth} Hari Kerja Efektif
          </span>
        </div>
      </div>

      {/* TREND KEHADIRAN KARYAWAN (12 BULAN & HARIAN) */}
      <AttendanceTrendChart
        records={records}
        employees={employees}
        selectedMonth={selectedMonth}
        onSelectMonth={(key) => setSelectedMonth(key)}
      />

      {/* REKAP BULANAN KARYAWAN */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800">
                Tabel Rekapitulasi Presensi Karyawan — Periode {currentMonthLabel}
              </span>
              <span className="text-[11px] text-blue-700 font-medium bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                Klik nama karyawan untuk membuka rincian harian
              </span>
            </div>
            <span className="text-xs text-slate-500">
              Total {employeeMonthlySummaries.length} Karyawan · Rata-rata Kehadiran: <strong className="text-blue-700">{avgAttendancePercentageMonthly}%</strong>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-semibold">
                  <th className="py-3 px-3 text-center w-12">No</th>
                  <th className="py-3 px-4">Nama Karyawan (Klik Rincian)</th>
                  <th className="py-3 px-3">Divisi / Dept</th>
                  <th className="py-3 px-3">Kantor</th>
                  <th className="py-3 px-3 text-right">Hadir (WFO)</th>
                  <th className="py-3 px-3 text-center">% Kehadiran</th>
                  <th className="py-3 px-3 text-right">Cuti/Izin</th>
                  <th className="py-3 px-3 text-right">Jam Kerja</th>
                  <th className="py-3 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employeeMonthlySummaries.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500">
                      <p className="text-sm font-medium">Tidak ada data karyawan yang sesuai filter</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Coba sesuaikan kata kunci pencarian atau filter divisi di atas
                      </p>
                    </td>
                  </tr>
                ) : (
                  employeeMonthlySummaries.map((emp) => {
                    const isExpanded = expandedEmployeeId === emp.id;
                    return (
                      <React.Fragment key={emp.id}>
                        <tr className="hover:bg-blue-50/40 transition-colors group">
                          {/* No with Accordion toggle */}
                          <td className="py-3 px-3 text-center font-mono text-slate-500">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => setExpandedEmployeeId(isExpanded ? null : emp.id)}
                                className="text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                                title={isExpanded ? 'Tutup rincian harian inline' : 'Buka rincian harian inline'}
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-blue-600" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <span>{emp.no}</span>
                            </div>
                          </td>

                          {/* Clickable Employee Name Button */}
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => setSelectedEmployeeForDetail(emp.employee)}
                              className="flex items-center gap-2.5 text-left group-hover:text-blue-700 transition-colors cursor-pointer"
                              title="Klik untuk membuka rincian harian karyawan ini"
                            >
                              <div className="w-8 h-8 rounded-lg bg-blue-100 group-hover:bg-blue-200 text-blue-700 font-bold flex items-center justify-center text-xs border border-blue-200 shrink-0 transition-colors">
                                {emp.name
                                  .split(' ')
                                  .map((n) => n[0])
                                  .slice(0, 2)
                                  .join('')}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 group-hover:text-blue-700 group-hover:underline flex items-center gap-1">
                                  <span>{emp.name}</span>
                                  <ExternalLink className="w-3 h-3 text-blue-500 opacity-60 group-hover:opacity-100" />
                                </div>
                                <span className="text-[11px] text-slate-500 font-normal">
                                  {emp.role}
                                </span>
                              </div>
                            </button>
                          </td>

                          {/* Department */}
                          <td className="py-3 px-3 text-slate-700 font-medium">
                            {emp.department}
                          </td>

                          {/* Office */}
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                              Kantor {emp.office}
                            </span>
                          </td>

                          {/* Hadir WFO */}
                          <td className="py-3 px-3 text-right font-mono font-bold text-blue-900">
                            {emp.presentDays} <span className="text-[10px] text-slate-400 font-normal">Hari</span>
                          </td>

                          {/* % Kehadiran */}
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                                emp.attendanceRate >= 95
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : emp.attendanceRate >= 80
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                              title={`Tingkat kehadiran: ${emp.presentDays}/${workdaysInSelectedMonth} hari kerja (${emp.attendanceRate}%)`}
                            >
                              {emp.attendanceRate}%
                            </span>
                          </td>

                          {/* Cuti/Izin */}
                          <td className="py-3 px-3 text-right font-mono text-purple-700">
                            {emp.leaveCount > 0 ? emp.leaveCount : '-'}
                          </td>

                          {/* Jam Kerja */}
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                            {emp.totalWorkHours} <span className="text-[10px] text-slate-400 font-normal">Jam</span>
                          </td>

                          {/* Action Button: Open Detail Modal */}
                          <td className="py-3 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => setSelectedEmployeeForDetail(emp.employee)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                              title="Buka rincian kalender presensi harian karyawan ini"
                            >
                              <CalendarDays className="w-3 h-3 text-blue-600" />
                              <span>Lihat Kalender</span>
                            </button>
                          </td>
                        </tr>

                        {/* Inline Accordion Row for Daily Breakdown */}
                        {isExpanded && (() => {
                          const calMonthKey = selectedMonth === 'all' ? '2026-04' : selectedMonth;
                          const [yrStr, mStr] = calMonthKey.split('-');
                          const yr = parseInt(yrStr, 10) || 2026;
                          const mn = parseInt(mStr, 10) || 4;
                          const daysInMonth = new Date(yr, mn, 0).getDate();
                          const firstDayIdx = new Date(yr, mn - 1, 1).getDay();
                          const offset = (firstDayIdx + 6) % 7; // Monday = 0
                          const recMap = new Map(emp.records.map((r) => [r.date, r]));
                          const calDaysHeader = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

                          return (
                            <tr className="bg-slate-50/90 border-y-2 border-blue-200">
                              <td colSpan={9} className="p-4">
                                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                                  {/* Accordion Header & View Mode Switcher */}
                                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                                    <div className="flex items-center gap-2">
                                      <CalendarDays className="w-4 h-4 text-blue-600" />
                                      <span className="font-bold text-xs text-slate-900">
                                        Rincian Kalender Presensi: <strong className="text-blue-700">{emp.name}</strong> ({currentMonthLabel})
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      {/* Mode Toggle: Kalender vs Tabel */}
                                      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                                        <button
                                          type="button"
                                          onClick={() => setAccordionViewMode('calendar')}
                                          className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-all cursor-pointer ${
                                            accordionViewMode === 'calendar'
                                              ? 'bg-white text-blue-700 shadow-2xs'
                                              : 'text-slate-600 hover:text-slate-900'
                                          }`}
                                        >
                                          <CalendarDays className="w-3 h-3" />
                                          <span>Kalender</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setAccordionViewMode('table')}
                                          className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-all cursor-pointer ${
                                            accordionViewMode === 'table'
                                              ? 'bg-white text-blue-700 shadow-2xs'
                                              : 'text-slate-600 hover:text-slate-900'
                                          }`}
                                        >
                                          <List className="w-3 h-3" />
                                          <span>Tabel</span>
                                        </button>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => setSelectedEmployeeForDetail(emp.employee)}
                                        className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                                      >
                                        <span>Buka Modal Penuh</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* ACCORDION VIEW 1: KALENDER GRID */}
                                  {accordionViewMode === 'calendar' && (
                                    <div className="space-y-2">
                                      <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                                        {/* Days Header */}
                                        <div className="grid grid-cols-7 bg-slate-100 border-b border-slate-200 text-center text-[11px] font-bold py-1.5">
                                          {calDaysHeader.map((d, i) => (
                                            <div key={d} className={i >= 5 ? 'text-amber-800' : 'text-slate-700'}>
                                              {d}
                                            </div>
                                          ))}
                                        </div>

                                        {/* Grid Cells */}
                                        <div className="grid grid-cols-7 gap-px bg-slate-200 p-px">
                                          {/* Offset blanks */}
                                          {Array.from({ length: offset }).map((_, i) => (
                                            <div key={`blank-${i}`} className="bg-slate-50/70 min-h-[64px] p-1.5 opacity-40" />
                                          ))}

                                          {/* Days 1..daysInMonth */}
                                          {Array.from({ length: daysInMonth }).map((_, i) => {
                                            const dayNum = i + 1;
                                            const dateStr = `${yr}-${String(mn).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                                            const dt = new Date(yr, mn - 1, dayNum);
                                            const dayOfWeek = dt.getDay();
                                            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                                            const rec = recMap.get(dateStr);
                                            const isPresent = rec?.status === 'tepat_waktu';

                                            return (
                                              <div
                                                key={dateStr}
                                                onClick={() => setSelectedEmployeeForDetail(emp.employee)}
                                                className={`min-h-[64px] p-1.5 flex flex-col justify-between transition-colors cursor-pointer select-none ${
                                                  isPresent
                                                    ? 'bg-emerald-50/60 hover:bg-emerald-100/70'
                                                    : isWeekend
                                                    ? 'bg-slate-100/60 hover:bg-slate-100'
                                                    : 'bg-white hover:bg-blue-50/50'
                                                }`}
                                                title={`Klik untuk rincian ${dateStr}`}
                                              >
                                                <div className="flex items-center justify-between">
                                                  <span className={`text-[10px] font-bold font-mono ${isWeekend ? 'text-slate-400' : 'text-slate-800'}`}>
                                                    {dayNum}
                                                  </span>
                                                  {rec && (
                                                    <span className={`text-[9px] font-bold px-1 rounded ${
                                                      isPresent
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : 'bg-slate-100 text-slate-700'
                                                    }`}>
                                                      {isPresent ? 'Hadir' : rec.status}
                                                    </span>
                                                  )}
                                                </div>

                                                <div className="mt-1 text-[9px] font-mono leading-tight">
                                                  {rec ? (
                                                    <div className="space-y-0.5">
                                                      <div className="text-slate-800 font-semibold truncate">
                                                        {rec.checkInTime ? rec.checkInTime.substring(0, 5) : '-'}
                                                      </div>
                                                      <div className="text-slate-600 truncate">
                                                        {rec.checkOutTime ? rec.checkOutTime.substring(0, 5) : '-'}
                                                      </div>
                                                    </div>
                                                  ) : (
                                                    <span className="text-[9px] text-slate-400 italic">
                                                      {isWeekend ? 'Libur' : '-'}
                                                    </span>
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>

                                      {/* Legend */}
                                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                                        <div className="flex items-center gap-3">
                                          <span className="flex items-center gap-1">
                                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                            Hadir WFO
                                          </span>
                                          <span className="flex items-center gap-1">
                                            <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                                            Libur / Akhir Pekan
                                          </span>
                                        </div>
                                        <span className="text-[10px] text-blue-600 font-medium">
                                          Klik kotak tanggal untuk membuka rincian penuh
                                        </span>
                                      </div>
                                    </div>
                                  )}

                                  {/* ACCORDION VIEW 2: TABEL LIST */}
                                  {accordionViewMode === 'table' && (
                                    emp.records.length === 0 ? (
                                      <p className="text-xs text-slate-500 py-3 text-center">
                                        Tidak ada catatan presensi harian untuk karyawan ini di periode {currentMonthLabel}.
                                      </p>
                                    ) : (
                                      <div className="overflow-x-auto max-h-56 overflow-y-auto border border-slate-200 rounded-lg">
                                        <table className="w-full text-left border-collapse text-[11px]">
                                          <thead className="bg-slate-100 sticky top-0 text-slate-700 font-semibold">
                                            <tr>
                                              <th className="py-2 px-3">Tanggal & Hari</th>
                                              <th className="py-2 px-3 text-right">Jam Masuk</th>
                                              <th className="py-2 px-3 text-right">Jam Pulang</th>
                                              <th className="py-2 px-3 text-right">Jam Kerja</th>
                                              <th className="py-2 px-3">Status</th>
                                              <th className="py-2 px-3">Catatan / Keterangan</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-100">
                                            {emp.records.map((r) => (
                                              <tr key={r.id} className="hover:bg-slate-50">
                                                <td className="py-1.5 px-3 whitespace-nowrap font-medium text-slate-800">
                                                  {r.dayName}, {r.date}
                                                </td>
                                                <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-800">
                                                  {r.checkInTime ? r.checkInTime.substring(0, 5) : '-'}
                                                </td>
                                                <td className="py-1.5 px-3 text-right font-mono text-slate-700">
                                                  {r.checkOutTime ? r.checkOutTime.substring(0, 5) : '-'}
                                                </td>
                                                <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-800">
                                                  {r.workHours > 0 ? `${r.workHours} Jam` : '-'}
                                                </td>
                                                <td className="py-1.5 px-3">
                                                  {getStatusBadge(r.status)}
                                                </td>
                                                <td className="py-1.5 px-3 text-slate-600 truncate max-w-[200px]" title={r.notes}>
                                                  {r.notes || '-'}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })()}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      {/* Modal Detail Data Kehadiran Seluruh Karyawan (Muncul saat bagian periode bulan di-klik) */}
      <MonthlyAttendanceDetailModal
        isOpen={isMonthlyDetailModalOpen}
        onClose={() => setIsMonthlyDetailModalOpen(false)}
        selectedMonth={selectedMonth}
        onSelectMonth={(m) => setSelectedMonth(m)}
        records={records}
        employees={employees}
        onSelectEmployee={(emp) => {
          setSelectedEmployeeForDetail(emp);
        }}
        onOpenPrintReport={onOpenPrintReport}
      />

      {/* Modal Rincian Harian Karyawan Saat Nama Di-klik */}
      <EmployeeMonthlyDetailModal
        employee={selectedEmployeeForDetail}
        isOpen={!!selectedEmployeeForDetail}
        onClose={() => setSelectedEmployeeForDetail(null)}
        monthKey={selectedMonth}
        monthLabel={currentMonthLabel}
        records={monthRecords}
        allEmployees={employees}
        onSelectEmployee={(emp) => setSelectedEmployeeForDetail(emp)}
      />
    </div>
  );
};
