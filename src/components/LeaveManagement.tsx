import React, { useState, useMemo } from 'react';
import {
  CalendarCheck,
  Clock,
  CheckCircle,
  XCircle,
  Plus,
  Info,
  Lock,
  Search,
  AlertTriangle,
  Users,
  Eye,
} from 'lucide-react';
import { AttendanceRecord, LeaveRequest, Employee, LeaveType } from '../types';
import {
  calculateWorkingDaysCount,
  formatIndonesianDate,
  getIndonesianMonthYear,
  toISODateString,
} from '../utils/dateUtils';
import { buildLeaveRequestsFromAttendance } from '../data/mockData';
import { isLockedMonth, LOCKED_PERIOD_LABEL } from '../utils/attendanceLockUtils';

interface LeaveManagementProps {
  leaveRequests: LeaveRequest[];
  attendanceRecords?: AttendanceRecord[];
  employees: Employee[];
  selectedMonth?: string;
  onSubmitLeave: (request: LeaveRequest) => void;
  onUpdateLeaveStatus: (id: string, status: 'disetujui' | 'ditolak') => void;
  readOnly?: boolean;
}

export const LeaveManagement: React.FC<LeaveManagementProps> = ({
  leaveRequests,
  attendanceRecords = [],
  employees,
  selectedMonth,
  onSubmitLeave,
  onUpdateLeaveStatus,
  readOnly = false,
}) => {
  const todayStr = toISODateString(new Date());
  const defaultOpenDate = isLockedMonth(todayStr) ? '2026-12-01' : todayStr;

  // Form states
  const [employeeId, setEmployeeId] = useState<string>(employees[0]?.id || '');
  const [type, setType] = useState<LeaveType>('cuti');
  const [startDate, setStartDate] = useState<string>(defaultOpenDate);
  const [endDate, setEndDate] = useState<string>(defaultOpenDate);
  const [reason, setReason] = useState<string>('');
  const [showForm, setShowForm] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Filter states
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | LeaveType>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Merge live attendance C/S/I records with any submitted/pending leave requests
  const syncedRequests = useMemo(() => {
    const attendanceLeaves = buildLeaveRequestsFromAttendance(attendanceRecords);
    const coveredKeys = new Set(
      attendanceLeaves.map((r) => `${r.employeeId}_${r.startDate}_${r.type}`)
    );

    const customRequests = leaveRequests.filter((req) => {
      if (req.id.startsWith('leave-att-')) return false;
      if (coveredKeys.has(`${req.employeeId}_${req.startDate}_${req.type}`)) return false;
      return true;
    });

    return [...customRequests, ...attendanceLeaves].sort(
      (a, b) => a.startDate.localeCompare(b.startDate) || a.employeeName.localeCompare(b.employeeName)
    );
  }, [attendanceRecords, leaveRequests]);

  // Available months present in Cuti/Sakit/Izin records
  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    syncedRequests.forEach((r) => {
      if (r.startDate.length >= 7) months.add(r.startDate.slice(0, 7));
    });
    if (selectedMonth) months.add(selectedMonth);
    return Array.from(months).sort();
  }, [syncedRequests, selectedMonth]);

  // Filtered rows for table
  const filteredRequests = useMemo(() => {
    return syncedRequests.filter((req) => {
      if (monthFilter !== 'all' && !req.startDate.startsWith(monthFilter)) {
        return false;
      }
      if (typeFilter !== 'all' && req.type !== typeFilter) {
        return false;
      }
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesName = req.employeeName.toLowerCase().includes(term);
        const matchesDept = req.department.toLowerCase().includes(term);
        const matchesReason = req.reason.toLowerCase().includes(term);
        if (!matchesName && !matchesDept && !matchesReason) return false;
      }
      return true;
    });
  }, [syncedRequests, monthFilter, typeFilter, searchTerm]);

  // Aggregate KPI totals from currently filtered (or overall active) C/S/I records
  const kpiStats = useMemo(() => {
    let totalCuti = 0;
    let totalSakit = 0;
    let totalIzin = 0;
    let pendingCount = 0;

    filteredRequests.forEach((req) => {
      if (req.status === 'ditolak') return;
      const days = req.totalWorkDays || 1;
      if (req.type === 'cuti') totalCuti += days;
      if (req.type === 'sakit') totalSakit += days;
      if (req.type === 'izin') totalIzin += days;
      if (req.status === 'menunggu') pendingCount += 1;
    });

    return {
      totalCuti,
      totalSakit,
      totalIzin,
      totalAll: totalCuti + totalSakit + totalIzin,
      pendingCount,
    };
  }, [filteredRequests]);

  // Per-employee summary breakdown (C, S, I totals matching the attendance data)
  const employeeLeaveSummaries = useMemo(() => {
    const map = new Map<
      string,
      { employeeId: string; name: string; department: string; cuti: number; sakit: number; izin: number }
    >();

    syncedRequests.forEach((req) => {
      if (req.status === 'ditolak') return;
      if (monthFilter !== 'all' && !req.startDate.startsWith(monthFilter)) return;
      const current = map.get(req.employeeId) || {
        employeeId: req.employeeId,
        name: req.employeeName,
        department: req.department,
        cuti: 0,
        sakit: 0,
        izin: 0,
      };
      const days = req.totalWorkDays || 1;
      if (req.type === 'cuti') current.cuti += days;
      if (req.type === 'sakit') current.sakit += days;
      if (req.type === 'izin') current.izin += days;
      map.set(req.employeeId, current);
    });

    return Array.from(map.values()).sort(
      (a, b) => b.cuti + b.sakit + b.izin - (a.cuti + a.sakit + a.izin) || a.name.localeCompare(b.name)
    );
  }, [syncedRequests, monthFilter]);

  // Compute calculated working days (Senin - Jumat)
  const totalWorkDays = calculateWorkingDaysCount(startDate, endDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setFormError(null);

    const emp = employees.find((item) => item.id === employeeId);
    if (!emp) return;

    if (isLockedMonth(startDate) || isLockedMonth(endDate)) {
      setFormError(
        `Periode ${LOCKED_PERIOD_LABEL} telah dikunci permanen sesuai data absensi final, sehingga tidak dapat menambahkan pengajuan baru pada tanggal tersebut.`
      );
      return;
    }

    if (endDate < startDate) {
      setFormError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    if (!reason.trim()) {
      setFormError('Mohon isi alasan atau keterangan pengajuan cuti/sakit/izin.');
      return;
    }

    const newRequest: LeaveRequest = {
      id: `leave-${Date.now()}`,
      employeeId: emp.id,
      employeeName: emp.name,
      department: emp.department,
      type,
      startDate,
      endDate,
      totalWorkDays: Math.max(1, totalWorkDays),
      reason: reason.trim(),
      status: 'menunggu',
      submittedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
    };

    onSubmitLeave(newRequest);
    setReason('');
    setFormError(null);
    setShowForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Header and Add Button */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span>Informasi Cuti, Sakit & Izin Karyawan</span>
            </h3>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              <Lock className="w-3 h-3" />
              <span>Tersinkron Data Absensi (Apr–Nov 2026)</span>
            </span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Menampilkan catatan <strong>Cuti (C)</strong>, <strong>Sakit (S)</strong>, dan <strong>Izin (I)</strong> sesuai data absensi aktual serta pengajuan baru (Senin–Jumat).
          </p>
        </div>

        {!readOnly ? (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowForm(!showForm);
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{showForm ? 'Tutup Form' : 'Ajukan Permohonan'}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-300 text-xs font-semibold shrink-0">
            <Eye className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Mode Tamu (Read-Only)</span>
          </span>
        )}
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <span className="text-[11px] font-mono font-bold text-orange-700 dark:text-orange-400 uppercase tracking-wider block">
            Cuti Tahunan (C)
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
              {kpiStats.totalCuti}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">Hari</span>
          </div>
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-1 block">
            Sesuai filter periode aktif
          </span>
        </div>

        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <span className="text-[11px] font-mono font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider block">
            Sakit (S)
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
              {kpiStats.totalSakit}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">Hari</span>
          </div>
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-1 block">
            Tercatat di matriks presensi
          </span>
        </div>

        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <span className="text-[11px] font-mono font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider block">
            Izin Resmi (I)
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
              {kpiStats.totalIzin}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">Hari</span>
          </div>
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-1 block">
            Disetujui / tercatat
          </span>
        </div>

        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <span className="text-[11px] font-mono font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider block">
            Total Ketidakhadiran
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
              {kpiStats.totalAll}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">Hari</span>
          </div>
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-1 block">
            {kpiStats.pendingCount > 0
              ? `${kpiStats.pendingCount} menunggu persetujuan`
              : `${employeeLeaveSummaries.length} karyawan tercatat`}
          </span>
        </div>
      </div>

      {/* Submission Form Modal/Card */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-6 shadow-xs space-y-4"
        >
          <h4 className="text-sm font-bold text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-zinc-800 pb-3">
            Formulir Permohonan Cuti, Sakit & Izin (Periode Terbuka ≥ Agu 2026)
          </h4>

          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Employee Picker */}
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Karyawan Pemohon
              </label>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.department})
                  </option>
                ))}
              </select>
            </div>

            {/* Type */}
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Jenis Permohonan
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as LeaveType)}
                className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="cuti">C - Cuti Tahunan</option>
                <option value="sakit">S - Sakit</option>
                <option value="izin">I - Izin Resmi</option>
              </select>
            </div>

            {/* Date Range Start */}
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Mulai Tanggal
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            {/* Date Range End */}
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            {/* Calculated Workdays notice */}
            <div className="sm:col-span-2 p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center justify-between text-xs text-blue-900 dark:text-blue-200">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>
                  Total Hari Kerja Terhitung: <strong>{totalWorkDays} Hari</strong> (Sabtu & Minggu otomatis diabaikan)
                </span>
              </div>
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Keterangan / Alasan Pengajuan
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan keterangan cuti, sakit, atau izin resmi..."
              rows={2}
              className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setFormError(null);
              }}
              className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs cursor-pointer"
            >
              Kirim Pengajuan
            </button>
          </div>
        </form>
      )}

      {/* Rekapitulasi Cuti, Sakit & Izin per Karyawan */}
      {employeeLeaveSummaries.length > 0 && (
        <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Ringkasan Cuti, Sakit & Izin per Karyawan</span>
            </h4>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              {monthFilter === 'all' ? 'Semua Periode' : getIndonesianMonthYear(monthFilter)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {employeeLeaveSummaries.map((item) => (
              <div
                key={item.employeeId}
                className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-bold text-xs text-zinc-900 dark:text-white truncate">
                    {item.name}
                  </p>
                  <p className="text-[10px] font-mono text-zinc-500 truncate">
                    {item.department}
                  </p>
                </div>
                <div className="flex items-center gap-1 font-mono text-[10px] font-bold shrink-0">
                  {item.cuti > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300 border border-orange-200 dark:border-orange-800">
                      C:{item.cuti}
                    </span>
                  )}
                  {item.sakit > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                      S:{item.sakit}
                    </span>
                  )}
                  {item.izin > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      I:{item.izin}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Leave Requests Table */}
      <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              Daftar Rincian Cuti, Sakit & Izin
            </h4>
            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
              Menampilkan {filteredRequests.length} dari {syncedRequests.length} catatan
            </span>
          </div>

          {/* Filters Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama karyawan atau keterangan..."
                className="w-full pl-8 pr-3 py-1.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="w-full px-3 py-1.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Semua Bulan ({syncedRequests.length} Catatan)</option>
                {availableMonths.map((mk) => (
                  <option key={mk} value={mk}>
                    {getIndonesianMonthYear(mk)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | LeaveType)}
                className="w-full px-3 py-1.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Semua Jenis (Cuti, Sakit, Izin)</option>
                <option value="cuti">C - Cuti Tahunan</option>
                <option value="sakit">S - Sakit</option>
                <option value="izin">I - Izin Resmi</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#d4d9df] dark:bg-[#19212d] border-b border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-bold text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4">Karyawan</th>
                <th className="py-3 px-4">Jenis</th>
                <th className="py-3 px-4">Tanggal / Periode</th>
                <th className="py-3 px-3 text-right">Durasi</th>
                <th className="py-3 px-4">Keterangan</th>
                <th className="py-3 px-4">Status & Sumber Data</th>
                <th className="py-3 px-3 text-center">Tindakan HR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500 dark:text-zinc-400">
                    Tidak ada catatan Cuti, Sakit, atau Izin sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => {
                  const emp = employees.find((e) => e.id === req.employeeId);
                  const name = emp ? emp.name : req.employeeName;
                  const dept = emp ? emp.department : req.department;
                  const isLocked = isLockedMonth(req.startDate);
                  const isSameDay = req.startDate === req.endDate;

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-bold text-zinc-900 dark:text-white">{name}</div>
                        <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                          {dept}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold border ${
                            req.type === 'cuti'
                              ? 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-800'
                              : req.type === 'sakit'
                              ? 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800'
                              : 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800'
                          }`}
                        >
                          {req.type === 'cuti'
                            ? 'C - Cuti Tahunan'
                            : req.type === 'sakit'
                            ? 'S - Sakit'
                            : 'I - Izin Resmi'}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                        {isSameDay
                          ? formatIndonesianDate(req.startDate)
                          : `${req.startDate} s/d ${req.endDate}`}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-zinc-900 dark:text-white whitespace-nowrap">
                        {req.totalWorkDays} Hari
                      </td>

                      <td
                        className="py-3 px-4 max-w-[260px] text-zinc-700 dark:text-zinc-300"
                        title={req.reason}
                      >
                        {req.reason}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {req.status === 'disetujui' && (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                                <CheckCircle className="w-3.5 h-3.5" /> Disetujui
                              </span>
                              {isLocked && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                                  <Lock className="w-2.5 h-2.5" /> Terkunci
                                </span>
                              )}
                            </div>
                            {req.reviewedBy && (
                              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">
                                {req.reviewedBy}
                              </span>
                            )}
                          </div>
                        )}
                        {req.status === 'ditolak' && (
                          <span className="text-xs font-semibold text-rose-700 dark:text-rose-400 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Ditolak
                          </span>
                        )}
                        {req.status === 'menunggu' && (
                          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> Menunggu HR
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {req.status === 'menunggu' && !isLocked && !readOnly ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onUpdateLeaveStatus(req.id, 'disetujui')}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateLeaveStatus(req.id, 'ditolak')}
                              className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              Tolak
                            </button>
                          </div>
                        ) : isLocked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-700 dark:text-amber-400">
                            <Lock className="w-3 h-3" /> Final
                          </span>
                        ) : readOnly ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-sky-700 dark:text-sky-400">
                            <Eye className="w-3 h-3" /> Read-Only
                          </span>
                        ) : (
                          <span className="text-zinc-400 text-[11px]">Selesai</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
