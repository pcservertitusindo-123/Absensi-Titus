import React from 'react';
import { CheckCircle2, Clock, Calendar } from 'lucide-react';
import { AttendanceRecord, CompanySettings, Employee } from '../types';

interface SummaryCardsProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  currentDateStr: string;
  isTodayWorkDay: boolean;
  companySettings: CompanySettings;
  currentDayName: string;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  employees,
  attendanceRecords,
  currentDateStr,
  isTodayWorkDay,
  companySettings,
  currentDayName,
}) => {
  // Filter records for the specified current date
  const todayRecords = attendanceRecords.filter((r) => r.date === currentDateStr);
  const totalEmployees = employees.filter((e) => e.active).length;

  const presentRecords = todayRecords.filter(
    (r) => r.status === 'tepat_waktu'
  );
  const leaveCount = todayRecords.filter(
    (r) => r.status === 'cuti' || r.status === 'sakit' || r.status === 'izin'
  ).length;

  const notPresentCount = Math.max(0, totalEmployees - presentRecords.length - leaveCount);
  const attendanceRate = totalEmployees > 0 ? Math.round((presentRecords.length / totalEmployees) * 100) : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      {/* Card 1: Total Hadir */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Tingkat Kehadiran Hari Ini</span>
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {presentRecords.length}
          </span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            / {totalEmployees} Karyawan ({attendanceRate}%)
          </span>
        </div>
        <div className="mt-2 text-xs text-slate-500 flex items-center gap-1.5">
          <span className="text-blue-600 font-medium">100% WFO di Kantor</span>
        </div>
      </div>

      {/* Card 3: Cuti, Sakit & Izin */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Cuti, Sakit & Izin</span>
          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
            <Calendar className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {leaveCount}
          </span>
          <span className="text-xs text-slate-500">Karyawan berhalangan</span>
        </div>
        <div className="mt-2 text-xs text-slate-500">
          {notPresentCount > 0 ? (
            <span>{notPresentCount} Karyawan belum presensi masuk</span>
          ) : (
            <span className="text-emerald-600">Seluruh staf sudah terdata</span>
          )}
        </div>
      </div>

      {/* Card 4: Jadwal Operasional Hari Kerja */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Jadwal Kerja (Senin - Jumat)</span>
          <div className={`p-2 rounded-lg ${isTodayWorkDay ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-600'}`}>
            <Clock className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-lg font-bold text-slate-900">
            {currentDayName}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded font-medium ${
            isTodayWorkDay ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`}>
            {isTodayWorkDay ? 'Hari Kerja Aktif' : 'Libur Akhir Pekan'}
          </span>
        </div>
        <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
          <span>Jam: {companySettings.schedule.checkInTarget} - {companySettings.schedule.checkOutTarget} WIB</span>
        </div>
      </div>
    </div>
  );
};
