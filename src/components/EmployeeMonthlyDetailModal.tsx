import React, { useState } from 'react';
import { 
  X, 
  Calendar, 
  Clock, 
  CheckCircle, 
  Download, 
  Printer, 
  Building, 
  ChevronLeft, 
  ChevronRight,
  MapPin,
  List,
  CalendarDays,
  CheckCircle2,
  Info,
  CalendarCheck
} from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, Employee } from '../types';
import { formatIndonesianDate, getIndonesianMonthYear, PERIOD_MONTHS } from '../utils/dateUtils';

interface EmployeeMonthlyDetailModalProps {
  employee: Employee | null;
  isOpen: boolean;
  onClose: () => void;
  monthKey: string;
  monthLabel: string;
  records: AttendanceRecord[];
  allEmployees: Employee[];
  onSelectEmployee: (emp: Employee) => void;
}

const DAYS_HEADER = [
  { short: 'Sen', full: 'Senin', isWeekend: false },
  { short: 'Sel', full: 'Selasa', isWeekend: false },
  { short: 'Rab', full: 'Rabu', isWeekend: false },
  { short: 'Kam', full: 'Kamis', isWeekend: false },
  { short: 'Jum', full: 'Jumat', isWeekend: false },
  { short: 'Sab', full: 'Sabtu', isWeekend: true },
  { short: 'Min', full: 'Minggu', isWeekend: true },
];

export const EmployeeMonthlyDetailModal: React.FC<EmployeeMonthlyDetailModalProps> = ({
  employee,
  isOpen,
  onClose,
  monthKey,
  monthLabel,
  records,
  allEmployees,
  onSelectEmployee,
}) => {
  // View mode inside modal: 'calendar' (default) vs 'table'
  const [viewMode, setViewMode] = useState<'calendar' | 'table'>('calendar');
  
  // Internal month selector for browsing when 'all' is chosen, or switching months
  const [currentMonthKey, setCurrentMonthKey] = useState<string>(
    monthKey !== 'all' ? monthKey : '2026-04'
  );

  // Selected day in calendar for expanded detail card
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);

  // Filter status for list/table view
  const [filterStatus, setFilterStatus] = useState<string>('all');

  if (!isOpen || !employee) return null;

  // Sync currentMonthKey if monthKey changes from parent and is specific
  const activeMonthKey = monthKey !== 'all' ? monthKey : currentMonthKey;
  const activeMonthLabel =
    PERIOD_MONTHS.find((m) => m.key === activeMonthKey)?.label ||
    (monthKey !== 'all' ? monthLabel : getIndonesianMonthYear(`${activeMonthKey}-01`));

  // Parse active year and month (1-indexed)
  const [yearStr, monthNumStr] = activeMonthKey.split('-');
  const year = parseInt(yearStr, 10) || 2026;
  const month = parseInt(monthNumStr, 10) || 4;

  // Filter records for this employee & active month
  const empRecords = records
    .filter((r) => r.employeeId === employee.id && r.date.startsWith(activeMonthKey))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Map of date string -> AttendanceRecord for instant O(1) lookup
  const recordMap = new Map<string, AttendanceRecord>();
  empRecords.forEach((r) => recordMap.set(r.date, r));

  // Calculate monthly stats for this employee
  const presentRecords = empRecords.filter(
    (r) => r.status === 'tepat_waktu'
  );
  const totalWorkHours = empRecords.reduce((acc, curr) => acc + (curr.workHours || 0), 0);
  const leaveCount = empRecords.filter(
    (r) => r.status === 'cuti' || r.status === 'sakit' || r.status === 'izin'
  ).length;

  const avgWorkHours = presentRecords.length > 0
    ? (totalWorkHours / presentRecords.length).toFixed(1)
    : '0';

  // Navigation between employees
  const currentIndex = allEmployees.findIndex((e) => e.id === employee.id);
  const prevEmployee = currentIndex > 0 ? allEmployees[currentIndex - 1] : null;
  const nextEmployee = currentIndex < allEmployees.length - 1 ? allEmployees[currentIndex + 1] : null;

  // Calendar calculations
  const totalDaysInMonth = new Date(year, month, 0).getDate();
  const firstDayOfWeekIndex = new Date(year, month - 1, 1).getDay(); // 0 = Sunday, 1 = Monday, ...
  const startOffset = (firstDayOfWeekIndex + 6) % 7; // Monday = 0, Tuesday = 1, ... Sunday = 6

  // Count weekdays in month
  let expectedWorkdaysInMonth = 0;
  for (let d = 1; d <= totalDaysInMonth; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    if (dow !== 0 && dow !== 6) expectedWorkdaysInMonth++;
  }
  const empAttendanceRate = expectedWorkdaysInMonth > 0 
    ? Math.min(100, Math.round((presentRecords.length / expectedWorkdaysInMonth) * 100))
    : 0;

  // Build calendar cells
  interface CalendarDayCell {
    dayNum: number;
    dateStr: string;
    dayName: string;
    isWeekend: boolean;
    record?: AttendanceRecord;
    isCurrentMonth: boolean;
  }

  const calendarCells: (CalendarDayCell | null)[] = [];

  // Blank padding cells for days before the 1st
  for (let i = 0; i < startOffset; i++) {
    calendarCells.push(null);
  }

  // Days 1 through totalDaysInMonth
  for (let d = 1; d <= totalDaysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dt = new Date(year, month - 1, d);
    const dayOfWeek = dt.getDay(); // 0 = Sunday, 6 = Saturday
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const dayName = DAYS_HEADER[(dayOfWeek + 6) % 7].full;
    const record = recordMap.get(dateStr);

    calendarCells.push({
      dayNum: d,
      dateStr,
      dayName,
      isWeekend,
      record,
      isCurrentMonth: true,
    });
  }

  // Active selected day detail record
  const activeSelectedRecord = selectedDayDate ? recordMap.get(selectedDayDate) : null;
  const activeSelectedCell = selectedDayDate 
    ? calendarCells.find((c) => c && c.dateStr === selectedDayDate) 
    : null;

  // Filtered list for table view
  const displayedTableRecords = empRecords.filter((r) => {
    if (filterStatus === 'all') return true;
    return r.status === filterStatus;
  });

  // Export single employee daily breakdown to CSV
  const handleExportEmployeeCSV = () => {
    const headers = [
      'No',
      'Nama Karyawan',
      'Departemen',
      'Kantor Cabang',
      'Bulan Periode',
      'Hari',
      'Tanggal',
      'Jam Masuk',
      'Jam Pulang',
      'Total Jam Kerja',
      'Status Kehadiran',
      'Lokasi Presensi',
      'Catatan',
    ];

    const rows = empRecords.map((r, idx) => [
      idx + 1,
      `"${employee.name}"`,
      `"${employee.department}"`,
      `"${employee.office || 'Tekno'}"`,
      `"${getIndonesianMonthYear(r.date)}"`,
      `"${r.dayName}"`,
      `"${r.date}"`,
      `"${r.checkInTime || '-'}"`,
      `"${r.checkOutTime || '-'}"`,
      `"${r.workHours}"`,
      `"${r.status === 'tepat_waktu' ? 'Hadir WFO' : r.status}"`,
      `"${r.location.address}"`,
      `"${r.notes || ''}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `kalender_absen_${employee.name.replace(/\s+/g, '_')}_${activeMonthKey}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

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
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#141923] text-zinc-900 dark:text-zinc-100 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 my-auto overflow-hidden">
        
        {/* Top Header & Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-sm border border-blue-200 shrink-0 shadow-2xs">
              {employee.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900">{employee.name}</h3>
                <span className="text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded">
                  Kantor {employee.office || 'Tekno'}
                </span>
                <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded">
                  Divisi {employee.department}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {employee.role} · Kalender Presensi Harian Bulan{' '}
                <strong className="text-blue-900 font-semibold">{activeMonthLabel}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
            {/* View Mode Switcher: Kalender vs Tabel */}
            <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Kalender</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Tabel</span>
              </button>
            </div>

            {/* Previous / Next Employee Switcher */}
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => prevEmployee && onSelectEmployee(prevEmployee)}
                disabled={!prevEmployee}
                className="p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed rounded hover:bg-white transition-colors cursor-pointer"
                title={prevEmployee ? `Karyawan sebelumnya: ${prevEmployee.name}` : 'Awal daftar'}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] px-2 font-mono text-slate-500">
                {currentIndex + 1}/{allEmployees.length}
              </span>
              <button
                type="button"
                onClick={() => nextEmployee && onSelectEmployee(nextEmployee)}
                disabled={!nextEmployee}
                className="p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed rounded hover:bg-white transition-colors cursor-pointer"
                title={nextEmployee ? `Karyawan berikutnya: ${nextEmployee.name}` : 'Akhir daftar'}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportEmployeeCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
              title="Ekspor kalender presensi karyawan ini ke CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
              title="Cetak kalender presensi ini"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cetak</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body Container */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
          {/* Monthly Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] text-slate-500 block">Tingkat Kehadiran (WFO)</span>
            <div className="flex items-baseline justify-center gap-1.5 mt-0.5">
              <span className="text-xl font-bold font-mono text-slate-900">{empAttendanceRate}%</span>
              <span className="text-xs text-slate-500 font-mono">({presentRecords.length}/{expectedWorkdaysInMonth} Hari)</span>
            </div>
            <span className="block text-[10px] text-blue-600 mt-0.5 font-medium">100% WFO di Kantor</span>
          </div>

          <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3">
            <span className="text-[11px] text-indigo-800 block">Izin & Cuti</span>
            <span className="text-xl font-bold font-mono text-indigo-700">
              {leaveCount} <span className="text-xs font-normal text-indigo-600">Hari</span>
            </span>
            <span className="block text-[10px] text-indigo-600 font-mono mt-0.5">
              Cuti tahunan, izin & sakit
            </span>
          </div>

          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] text-blue-800 block">Total Jam Kerja</span>
            <span className="text-xl font-bold font-mono text-blue-900">
              {totalWorkHours.toFixed(1)} <span className="text-xs font-normal text-blue-600">Jam</span>
            </span>
            <span className="block text-[10px] text-blue-600 font-mono mt-0.5">
              Rata-rata: {avgWorkHours} Jam/Hari
            </span>
          </div>
        </div>

        {/* TAMPILAN 1: KALENDER PRESENSI BULANAN (Default) */}
        {viewMode === 'calendar' && (
          <div className="space-y-3">
            {/* Calendar Controls & Legend */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 px-1">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="text-xs font-bold text-slate-800">
                  Kalender Presensi: {activeMonthLabel}
                </span>
                <span className="text-[11px] text-slate-500">
                  (Klik tanggal untuk melihat rincian lengkap)
                </span>
              </div>

              {/* Legend */}
              <div className="flex items-center gap-3 text-[11px] flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span className="text-slate-600">Hadir WFO</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
                  <span className="text-slate-600">Cuti / Izin</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300"></span>
                  <span className="text-slate-500">Libur / Akhir Pekan</span>
                </div>
              </div>
            </div>

            {/* Calendar Grid Container */}
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
              {/* Day of Week Header */}
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-100/90 text-center text-xs font-bold text-slate-700 py-2">
                {DAYS_HEADER.map((d) => (
                  <div key={d.short} className={d.isWeekend ? 'text-amber-800' : 'text-slate-800'}>
                    <span className="hidden sm:inline">{d.full}</span>
                    <span className="sm:hidden">{d.short}</span>
                  </div>
                ))}
              </div>

              {/* Calendar Grid Cells */}
              <div className="grid grid-cols-7 gap-px bg-slate-200 p-px">
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`blank-${idx}`}
                        className="bg-slate-50/60 min-h-[82px] sm:min-h-[96px] p-2 opacity-50"
                      />
                    );
                  }

                  const { dayNum, dateStr, isWeekend, record } = cell;
                  const isSelected = selectedDayDate === dateStr;
                  const hasRecord = !!record;
                  const isPresent = record?.status === 'tepat_waktu';
                  const isLeave = record?.status === 'cuti' || record?.status === 'sakit' || record?.status === 'izin';

                  return (
                    <div
                      key={dateStr}
                      onClick={() => setSelectedDayDate(dateStr)}
                      className={`min-h-[82px] sm:min-h-[96px] p-2 flex flex-col justify-between transition-all cursor-pointer select-none text-left ${
                        isSelected
                          ? 'ring-2 ring-blue-600 ring-inset bg-blue-50/40 z-10'
                          : ''
                      } ${
                        isPresent
                          ? 'bg-emerald-50/50 hover:bg-emerald-50'
                          : isLeave
                          ? 'bg-purple-50/50 hover:bg-purple-50'
                          : isWeekend
                          ? 'bg-slate-100/60 hover:bg-slate-100 text-slate-400'
                          : 'bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {/* Top Bar inside cell: Date number & status badge */}
                      <div className="flex items-start justify-between gap-1">
                        <span
                          className={`text-xs font-bold font-mono rounded px-1.5 py-0.5 ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : isWeekend
                              ? 'text-slate-400 font-medium'
                              : 'text-slate-800'
                          }`}
                        >
                          {String(dayNum).padStart(2, '0')}
                        </span>

                        {hasRecord && (
                          <div>
                            {isPresent && (
                              <span
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300"
                                title="Hadir WFO"
                              >
                                <CheckCircle className="w-2.5 h-2.5 text-emerald-600" />
                                <span className="hidden sm:inline">Hadir</span>
                              </span>
                            )}
                            {isLeave && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800">
                                {record.status}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Middle & Bottom: In/Out Times and Work Hours */}
                      <div className="mt-1 space-y-0.5">
                        {hasRecord ? (
                          <>
                            {record.checkInTime && (
                              <div className="text-[10px] sm:text-[11px] font-mono leading-tight flex items-center justify-between text-slate-800">
                                <span className="text-slate-500 font-sans text-[9px] sm:text-[10px]">In</span>
                                <span className="font-bold">{record.checkInTime.substring(0, 5)}</span>
                              </div>
                            )}

                            {record.checkOutTime && (
                              <div className="text-[10px] sm:text-[11px] font-mono leading-tight flex items-center justify-between text-slate-700">
                                <span className="text-slate-500 font-sans text-[9px] sm:text-[10px]">Out</span>
                                <span>{record.checkOutTime.substring(0, 5)}</span>
                              </div>
                            )}

                            {record.workHours > 0 && (
                              <div className="text-[10px] font-mono font-semibold text-blue-700 text-right pt-0.5">
                                {record.workHours} Jam
                              </div>
                            )}
                          </>
                        ) : isWeekend ? (
                          <div className="text-[10px] text-slate-400 italic text-center py-2">
                            Libur
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-400 italic text-center py-2">
                            Tidak ada scan
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Expanded Detail Card (appears when clicking any tile) */}
            {selectedDayDate && (
              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 animate-in fade-in duration-150 space-y-2">
                <div className="flex items-center justify-between border-b border-blue-200 pb-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-blue-900">
                      Rincian Presensi: {activeSelectedCell?.dayName}, {selectedDayDate}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDayDate(null)}
                    className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer font-medium"
                  >
                    Tutup Rincian Hari
                  </button>
                </div>

                {activeSelectedRecord ? (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs pt-1">
                    <div>
                      <span className="text-slate-500 block text-[11px]">Jam Masuk Biometrik</span>
                      <span className="font-mono font-bold text-slate-900 text-sm">
                        {activeSelectedRecord.checkInTime || '-'} WIB
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-[11px]">Jam Pulang Biometrik</span>
                      <span className="font-mono font-bold text-slate-900 text-sm">
                        {activeSelectedRecord.checkOutTime || '-'} WIB
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-[11px]">Durasi Jam Kerja</span>
                      <span className="font-mono font-bold text-blue-800 text-sm">
                        {activeSelectedRecord.workHours > 0 ? `${activeSelectedRecord.workHours} Jam Efektif` : '-'}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-[11px]">Status Kehadiran</span>
                      <div className="mt-0.5">
                        {getStatusBadge(activeSelectedRecord.status)}
                      </div>
                    </div>

                    <div className="sm:col-span-4 pt-1 border-t border-blue-100 flex items-center justify-between gap-2 text-slate-600 text-[11px]">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {activeSelectedRecord.location.address}
                      </span>
                      {activeSelectedRecord.notes && (
                        <span className="font-medium text-slate-700 italic">
                          Catatan: {activeSelectedRecord.notes}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="py-2 text-xs text-slate-600">
                    <p>
                      {activeSelectedCell?.isWeekend
                        ? 'Hari akhir pekan (Sabtu/Minggu) — Jadwal libur kerja resmi PT Titus Tekform Indonesia.'
                        : 'Tidak ada catatan presensi biometrik untuk hari kerja ini (Libur nasional atau izin berhalangan).'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAMPILAN 2: TABEL KRONOLOGIS (List View alternatif) */}
        {viewMode === 'table' && (
          <div className="space-y-3">
            {/* Filter bar for table view */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>Rincian Presensi Harian ({displayedTableRecords.length} Catatan):</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 text-[11px]">Filter:</span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setFilterStatus('all')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      filterStatus === 'all'
                        ? 'bg-white text-slate-900 font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semua ({empRecords.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterStatus('tepat_waktu')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      filterStatus === 'tepat_waktu'
                        ? 'bg-white text-emerald-800 font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Hadir WFO ({presentRecords.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterStatus('leave')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      filterStatus === 'leave'
                        ? 'bg-white text-purple-800 font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Izin / Cuti ({leaveCount})
                  </button>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[380px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold z-10 shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-3 text-center w-10">No</th>
                    <th className="py-2.5 px-3">Hari / Tanggal</th>
                    <th className="py-2.5 px-3 text-right">Jam Masuk</th>
                    <th className="py-2.5 px-3 text-right">Jam Pulang</th>
                    <th className="py-2.5 px-3 text-right">Jam Kerja</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Catatan / Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {displayedTableRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        <p className="text-sm font-medium">Tidak ada rekaman harian yang sesuai filter</p>
                        <p className="text-xs text-slate-400 mt-1">
                          Karyawan tidak memiliki data kehadiran pada kriteria ini di periode {activeMonthLabel}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    displayedTableRecords.map((r, idx) => (
                      <tr key={r.id || `${r.date}-${idx}`} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{r.dayName}</div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">{r.date}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-800">
                          {r.checkInTime ? r.checkInTime.substring(0, 5) : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {r.checkOutTime ? r.checkOutTime.substring(0, 5) : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-800">
                          {r.workHours > 0 ? `${r.workHours} Jam` : '-'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {getStatusBadge(r.status)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 text-[11px] max-w-[260px] truncate" title={r.notes}>
                          {r.notes || '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400 shrink-0">
          <div className="flex items-center gap-2">
            <Building className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Presensi WFO Terverifikasi Sistem PT Titus Tekform Indonesia</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 rounded-lg font-semibold transition-colors cursor-pointer"
            >
              Tutup Kalender
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
