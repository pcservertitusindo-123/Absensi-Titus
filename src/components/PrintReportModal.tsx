import React, { useState } from 'react';
import { Printer, X, Calendar } from 'lucide-react';
import { AttendanceRecord, CompanySettings, Employee } from '../types';
import { formatIndonesianDate, PERIOD_MONTHS } from '../utils/dateUtils';

interface PrintReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  companySettings: CompanySettings;
}

export const PrintReportModal: React.FC<PrintReportModalProps> = ({
  isOpen,
  onClose,
  employees,
  attendanceRecords,
  companySettings,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  if (!isOpen) return null;

  const printDate = formatIndonesianDate(new Date());

  const filteredRecords = selectedMonth === 'all'
    ? attendanceRecords
    : attendanceRecords.filter((r) => r.date.startsWith(selectedMonth));

  const periodLabel = selectedMonth === 'all'
    ? 'April 2026 – Maret 2027 (12 Bulan)'
    : PERIOD_MONTHS.find((m) => m.key === selectedMonth)?.label || selectedMonth;

  // Aggregate stats per employee
  const employeeSummaries = employees.map((emp, index) => {
    const empRecords = filteredRecords.filter((r) => r.employeeId === emp.id);
    const presentRecords = empRecords.filter(
      (r) => r.status === 'tepat_waktu'
    );
    const leaveCount = empRecords.filter(
      (r) => r.status === 'cuti' || r.status === 'sakit' || r.status === 'izin'
    ).length;
    const totalWorkHours = empRecords.reduce((acc, curr) => acc + (curr.workHours || 0), 0);

    return {
      no: index + 1,
      id: emp.id,
      name: emp.name,
      department: emp.department,
      office: emp.office || 'Tekno',
      role: emp.role,
      presentDays: presentRecords.length,
      leaveCount,
      totalWorkHours: Number(totalWorkHours.toFixed(1)),
    };
  });

  const totalPresent = employeeSummaries.reduce((acc, curr) => acc + curr.presentDays, 0);
  const totalLeave = employeeSummaries.reduce((acc, curr) => acc + curr.leaveCount, 0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-5 sm:p-7 shadow-2xl border border-slate-200 my-auto max-h-[92vh] overflow-y-auto space-y-6 scrollbar-thin">
        {/* Modal Controls (Hidden in Print) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 no-print border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-bold text-slate-900">
              Pratinjau Cetak Laporan Resmi Presensi Karyawan
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Month Filter Picker for Printing */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2 py-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-transparent text-xs text-slate-800 font-medium focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Periode (April 2026 – Maret 2027)</option>
                {PERIOD_MONTHS.map((pm) => (
                  <option key={pm.key} value={pm.key}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak (Print / PDF)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div className="print-area space-y-6 text-slate-900 bg-white">
          {/* Official Letterhead / Kop Surat */}
          <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold tracking-tight uppercase">
                {companySettings.companyName}
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {companySettings.officeAddress}
              </p>
              <p className="text-[11px] text-slate-500">
                Divisi Sumber Daya Manusia & Operasional · Email: hr@{companySettings.companyName.toLowerCase().replace(/\s+/g, '')}.co.id
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs font-mono font-bold border border-slate-300 px-2.5 py-1 rounded">
                DOKUMEN RESMI
              </span>
            </div>
          </div>

          {/* Report Title & Period Header */}
          <div className="text-center space-y-1">
            <h2 className="text-base font-bold uppercase tracking-wider">
              Laporan Rekapitulasi Presensi & Kehadiran Kerja
            </h2>
            <p className="text-xs text-slate-700">
              Periode Laporan: <strong className="text-blue-900 font-semibold">{periodLabel}</strong>
            </p>
            <p className="text-xs text-slate-600">
              Pola Kerja: <strong>Senin sampai Jumat (100% WFO di Kantor)</strong> (Jam Kerja: {companySettings.schedule.checkInTarget} – {companySettings.schedule.checkOutTarget} WIB)
            </p>
            <p className="text-[11px] text-slate-500 font-mono">
              Tanggal Cetak: {printDate}
            </p>
          </div>

          {/* Summary KPI Matrix */}
          <div className="grid grid-cols-4 gap-3 text-center border border-slate-200 rounded-lg p-3 text-xs bg-slate-50">
            <div>
              <span className="text-slate-500 block">Total Karyawan</span>
              <span className="text-sm font-bold font-mono">{employees.length} Orang</span>
            </div>
            <div>
              <span className="text-slate-500 block">Total Hadir (WFO)</span>
              <span className="text-sm font-bold font-mono text-emerald-700">{totalPresent} Hari</span>
            </div>
            <div>
              <span className="text-slate-500 block">Total Jam Kerja</span>
              <span className="text-sm font-bold font-mono text-slate-700">
                {employeeSummaries.reduce((acc, curr) => acc + curr.totalWorkHours, 0).toFixed(1)} Jam
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Total Cuti / Izin / Sakit</span>
              <span className="text-sm font-bold font-mono text-purple-700">{totalLeave} Kali</span>
            </div>
          </div>

          {/* Detailed Employee Attendance Table */}
          <table className="w-full text-left border-collapse text-xs border border-slate-300">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-800">
                <th className="py-2 px-2.5 border-r border-slate-300 text-center w-8">No</th>
                <th className="py-2 px-3 border-r border-slate-300">Nama Lengkap</th>
                <th className="py-2 px-3 border-r border-slate-300">Divisi / Dept</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Kantor</th>
                <th className="py-2 px-2.5 border-r border-slate-300 text-right">Hadir (WFO)</th>
                <th className="py-2 px-2.5 border-r border-slate-300 text-right">Cuti/Izin</th>
                <th className="py-2 px-3 text-right">Total Jam Kerja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {employeeSummaries.map((emp) => (
                <tr key={emp.id || emp.name}>
                  <td className="py-2 px-2.5 border-r border-slate-200 text-center font-mono">{emp.no}</td>
                  <td className="py-2 px-3 border-r border-slate-200 font-medium text-slate-900">{emp.name}</td>
                  <td className="py-2 px-3 border-r border-slate-200 text-slate-600">{emp.department} · {emp.role}</td>
                  <td className="py-2 px-2.5 border-r border-slate-200 text-slate-700 font-medium">{emp.office}</td>
                  <td className="py-2 px-2.5 border-r border-slate-200 text-right font-mono font-semibold text-blue-800">{emp.presentDays}</td>
                  <td className="py-2 px-2.5 border-r border-slate-200 text-right font-mono">{emp.leaveCount}</td>
                  <td className="py-2 px-3 text-right font-mono font-semibold">{emp.totalWorkHours} Jam</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Indonesian Formal Signature Blocks */}
          {(() => {
            const marioSigner = employees.find((e) => e.name.toLowerCase() === 'mario' || e.name.toLowerCase().includes('mario')) || employees[0];
            return (
              <div className="grid grid-cols-2 gap-8 pt-8 text-xs text-center print-break-inside-avoid">
                <div className="space-y-16">
                  <div>
                    <p className="text-slate-500">Karyawan Yang Bersangkutan,</p>
                    <p className="font-semibold text-slate-800">{marioSigner?.role || 'Staff'}</p>
                  </div>
                  <div>
                    <p className="font-bold underline text-slate-900">{marioSigner?.name || 'Mario'}</p>
                    <p className="text-slate-500 text-[11px]">
                      {marioSigner?.department ? `${marioSigner.department} (Kantor ${marioSigner.office || 'Tekno'}) · ` : ''}
                      {companySettings.companyName}
                    </p>
                  </div>
                </div>

                <div className="space-y-16">
                  <div>
                    <p className="text-slate-500">Mengetahui & Menyetujui,</p>
                    <p className="font-semibold text-slate-800">Direksi / Manajemen Operasional</p>
                  </div>
                  <div>
                    <p className="font-bold underline text-slate-900">Pimpinan {companySettings.companyName}</p>
                    <p className="text-slate-500 text-[11px]">Verifikasi Sistem Presensi Google SSO</p>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
