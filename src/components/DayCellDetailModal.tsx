import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Building,
  User,
  MapPin,
  CalendarDays,
  FileText,
  Lock,
  ShieldCheck,
  ShieldAlert,
  Edit3,
  Save,
  Home,
  Briefcase,
  History,
  AlertCircle,
  Eye
} from 'lucide-react';
import { Employee, AttendanceRecord, AttendanceStatus, WorkType } from '../types';
import { DayMatrixCell } from '../utils/matrixUtils';
import { formatIndonesianDate, calculateWorkHours } from '../utils/dateUtils';
import { GoogleUser } from '../types/auth';
import { isLockedMonth, LOCKED_PERIOD_LABEL } from '../utils/attendanceLockUtils';

interface DayCellDetailModalProps {
  cell: DayMatrixCell | null;
  employee: Employee | null;
  currentUser: GoogleUser | null;
  canVerifyPresensi?: boolean;
  existingRecord?: AttendanceRecord | null;
  onSaveAttendance?: (record: AttendanceRecord) => void;
  onClose: () => void;
  onOpenEmployeeCalendar?: (emp: Employee) => void;
}

const MAX_EDITS_ALLOWED = 2;

export const DayCellDetailModal: React.FC<DayCellDetailModalProps> = ({
  cell,
  employee,
  currentUser,
  canVerifyPresensi = false,
  existingRecord,
  onSaveAttendance,
  onClose,
  onOpenEmployeeCalendar,
}) => {
  // Unconditionally declare all hooks at the top of the component
  const [isEditing, setIsEditing] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const initialWorkType: WorkType = existingRecord?.workType || (cell?.notes?.includes('Visit') ? 'Visit Customer' : cell?.notes?.includes('WFH') ? 'WFH' : 'WFO');
  const [workType, setWorkType] = useState<WorkType>(initialWorkType);
  const [customerName, setCustomerName] = useState<string>(existingRecord?.customerName || '');
  const [customerAddress, setCustomerAddress] = useState<string>(existingRecord?.customerAddress || '');
  
  const initialStatus: AttendanceStatus = existingRecord?.status || (
    cell?.statusCode === 'H' ? 'tepat_waktu' :
    cell?.statusCode === 'I' ? 'izin' :
    cell?.statusCode === 'C' ? 'cuti' :
    cell?.statusCode === 'S' ? 'sakit' :
    cell?.statusCode === 'A' ? 'alpha' : 'tepat_waktu'
  );

  const [status, setStatus] = useState<AttendanceStatus>(initialStatus);
  const [checkInTime, setCheckInTime] = useState<string>(
    cell?.checkInTime ? cell.checkInTime.substring(0, 5) : '08:00'
  );
  const [checkOutTime, setCheckOutTime] = useState<string>(
    cell?.checkOutTime ? cell.checkOutTime.substring(0, 5) : '17:00'
  );
  const [workHours, setWorkHours] = useState<number>(cell?.workHours || 8.5);
  const [notes, setNotes] = useState<string>(cell?.notes || '');

  // Reset form when cell or employee changes
  useEffect(() => {
    if (!cell || !employee) return;
    setIsEditing(false);
    setSaveSuccess(false);
    const wt: WorkType = existingRecord?.workType || (cell.notes?.includes('Visit') ? 'Visit Customer' : cell.notes?.includes('WFH') ? 'WFH' : 'WFO');
    setWorkType(wt);
    setCustomerName(existingRecord?.customerName || '');
    setCustomerAddress(existingRecord?.customerAddress || '');

    const st: AttendanceStatus = existingRecord?.status || (
      cell.statusCode === 'H' ? 'tepat_waktu' :
      cell.statusCode === 'I' ? 'izin' :
      cell.statusCode === 'C' ? 'cuti' :
      cell.statusCode === 'S' ? 'sakit' :
      cell.statusCode === 'A' ? 'alpha' : 'tepat_waktu'
    );
    setStatus(st);
    setCheckInTime(cell.checkInTime ? cell.checkInTime.substring(0, 5) : (st === 'izin' || st === 'cuti' || st === 'sakit' ? '' : '08:00'));
    setCheckOutTime(cell.checkOutTime ? cell.checkOutTime.substring(0, 5) : (st === 'izin' || st === 'cuti' || st === 'sakit' ? '' : '17:00'));
    setWorkHours(cell.workHours || 8.5);
    setNotes(cell.notes || '');
  }, [cell, employee, existingRecord]);

  // Safe early return AFTER all hooks have been declared
  if (!cell || !employee) return null;

  // 1. Division / Role Check: Is employee in Sales?
  const isSalesEmployee = Boolean(
    employee.department.toLowerCase().includes('sales') ||
    employee.role.toLowerCase().includes('sales')
  );

  // 2. User Verification Privilege Check (Mode Tamu always Read-Only)
  const isGuestMode = currentUser?.accessMode === 'guest';
  const hasVerificationAccess = Boolean(
    !isGuestMode &&
    (currentUser?.hasVerificationAccess || canVerifyPresensi)
  );

  // 3. Attendance Data Presence Check
  // "tidak ada data di status kehadiran" -> cell status is '-' / 'Tidak Ada Data' or no recorded check in/out
  const hasNoAttendanceData = Boolean(
    cell.statusCode === '-' ||
    cell.label.toLowerCase().includes('tidak ada data') ||
    (!existingRecord && cell.statusCode !== 'X') ||
    (existingRecord && !existingRecord.checkInTime && !existingRecord.checkOutTime && existingRecord.status === 'alpha')
  );

  // 4. Edit Quota / Count Tracker (Maksimal 2 kali pengubahan)
  const currentEditCount = Number(existingRecord?.editCount ?? cell.editCount ?? 0);
  const remainingEdits = Math.max(0, MAX_EDITS_ALLOWED - currentEditCount);
  const isLimitReached = currentEditCount >= MAX_EDITS_ALLOWED;

  // 0. Archive Lock Check (April 2026 - November 2026 dikunci permanen)
  const isPeriodLocked = Boolean(
    isLockedMonth(cell.dateStr) || existingRecord?.locked
  );

  // 5. Final Permission Evaluation
  let canEdit = false;
  let accessDenialReason: string | null = null;

  if (isPeriodLocked) {
    accessDenialReason = `Arsip Terkunci Permanen (${LOCKED_PERIOD_LABEL}): Data absensi bulan April 2026 sampai November 2026 sudah disimpan dan dikunci secara permanen sehingga tidak dapat diubah.`;
  } else if (isGuestMode) {
    accessDenialReason = 'Mode Tamu (Read-Only): Anda masuk sebagai tamu sehingga hanya dapat melihat dan mengunduh data. Untuk mengedit presensi, masuk menggunakan Mode Full Akses dengan email Verifikator terdaftar.';
  } else if (!hasVerificationAccess) {
    accessDenialReason = 'Akses Terbatas: Pengubahan catatan presensi hanya dapat dilakukan oleh akun dengan status Verifikator Presensi.';
  } else if (isLimitReached) {
    accessDenialReason = `Batas Kuota Tercapai: Catatan presensi ini sudah diubah ${currentEditCount} kali (batas maksimal adalah ${MAX_EDITS_ALLOWED} kali pengubahan).`;
  } else if (isSalesEmployee) {
    canEdit = true;
  } else if (hasNoAttendanceData) {
    canEdit = true;
  } else {
    accessDenialReason = 'Presensi Terkunci (Non-Sales): Karyawan divisi non-sales hanya dapat diedit/diisi jika status kehadiran belum memiliki data (kosong).';
  }

  // Recalculate work hours when times change in edit mode
  const handleCheckInChange = (newIn: string) => {
    setCheckInTime(newIn);
    if (newIn && checkOutTime) {
      const wh = calculateWorkHours(newIn, checkOutTime);
      setWorkHours(wh > 0 ? wh : 8.5);
    }
  };

  const handleCheckOutChange = (newOut: string) => {
    setCheckOutTime(newOut);
    if (checkInTime && newOut) {
      const wh = calculateWorkHours(checkInTime, newOut);
      setWorkHours(wh > 0 ? wh : 8.5);
    }
  };

  const handleSave = () => {
    if (!onSaveAttendance || !canEdit || isPeriodLocked) return;

    let effectiveAddress = existingRecord?.location?.address || 'Taman Tekno Blok L2 No. 6-7';
    if (workType === 'Visit Customer') {
      const cName = customerName.trim() || 'Klien Titus';
      const cAddr = customerAddress.trim() || 'Lokasi Kunjungan Lapangan';
      effectiveAddress = `${cAddr} (${cName})`;
    } else if (workType === 'WFH') {
      effectiveAddress = 'Rumah / Remote (WFH)';
    } else {
      effectiveAddress = 'Kantor PT Titus Tekform (Taman Tekno)';
    }

    let effectiveNote = notes.trim();
    if (!effectiveNote) {
      if (workType === 'Visit Customer') {
        effectiveNote = `Visit Customer: ${customerName.trim() || 'Klien'}${customerAddress.trim() ? ` - ${customerAddress.trim()}` : ''}`;
      } else if (workType === 'WFH') {
        effectiveNote = 'Presensi WFH (Work From Home) Disetujui Verifikator';
      } else {
        effectiveNote = `Presensi WFO Kantor ${employee.office || 'Tekno'} Disetujui Verifikator`;
      }
    }

    const nextEditCount = currentEditCount + 1;

    const updated: AttendanceRecord = {
      id: existingRecord?.id || cell.recordId || `rec-${cell.dateStr}-${employee.id}`,
      employeeId: employee.id,
      employeeNip: employee.nip || '',
      employeeName: employee.name,
      department: employee.department,
      office: employee.office || 'Tekno',
      date: cell.dateStr,
      dayName: (cell.dayName as any) || 'Senin',
      checkInTime: checkInTime ? (checkInTime.length === 5 ? `${checkInTime}:00` : checkInTime) : null,
      checkOutTime: checkOutTime ? (checkOutTime.length === 5 ? `${checkOutTime}:00` : checkOutTime) : null,
      status,
      workHours: Number(workHours) || 0,
      workType,
      customerName: workType === 'Visit Customer' ? customerName.trim() : undefined,
      customerAddress: workType === 'Visit Customer' ? customerAddress.trim() : undefined,
      editCount: nextEditCount,
      lastEditedBy: currentUser?.name || 'Mario Hosen (Verifikator)',
      lastEditedAt: new Date().toISOString(),
      location: {
        lat: existingRecord?.location?.lat || -6.3475,
        lng: existingRecord?.location?.lng || 106.671,
        address: effectiveAddress,
        distanceToOffice: workType === 'WFO' ? (existingRecord?.location?.distanceToOffice ?? 25) : 0,
        withinRadius: true,
      },
      notes: effectiveNote,
      isWeekend: cell.isWeekend,
    };

    onSaveAttendance(updated);
    setSaveSuccess(true);
    setIsEditing(false);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-100"
    >
      <div
        className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-700 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100 transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#d4d9df] dark:bg-[#19212d] px-5 py-4 flex items-center justify-between border-b border-zinc-300 dark:border-zinc-700">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg text-white font-bold flex items-center justify-center text-xs ${
              isSalesEmployee ? 'bg-purple-600' : 'bg-blue-600'
            }`}>
              {cell.statusCode}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold leading-tight">
                  Detail Presensi Harian
                </h3>
                {isPeriodLocked && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-semibold font-mono border border-amber-300 dark:border-amber-800">
                    <Lock className="w-2.5 h-2.5" />
                    Terkunci
                  </span>
                )}
                {isSalesEmployee ? (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 font-semibold font-mono">
                    Sales Staff
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 font-semibold font-mono">
                    Non-Sales
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
                {cell.dayName}, {formatIndonesianDate(cell.dateStr)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
          {/* Employee Chip & Quota Status */}
          <div className="flex items-center justify-between gap-3 p-3 bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-full font-bold flex items-center justify-center text-sm shrink-0 ${
                isSalesEmployee
                  ? 'bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300'
                  : 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300'
              }`}>
                {employee.name.charAt(0)}
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-sm text-zinc-900 dark:text-white truncate">
                  {employee.name}
                </h4>
                <p className="text-[11px] text-zinc-500 font-mono truncate">
                  {employee.role} · <span className={isSalesEmployee ? 'text-purple-600 dark:text-purple-400 font-semibold' : ''}>{employee.department}</span> · Kantor {employee.office || 'Tekno'}
                </p>
              </div>
            </div>

            {/* Edit Quota Indicator Badge */}
            <div className="text-right shrink-0">
              <span className="text-[10px] text-zinc-500 block mb-0.5">Kuota Edit:</span>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-md border ${
                  remainingEdits === 2
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800'
                    : remainingEdits === 1
                    ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800'
                    : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800'
                }`}
                title={`Catatan ini telah diubah ${currentEditCount} kali dari maksimal ${MAX_EDITS_ALLOWED} kali`}
              >
                <History className="w-3 h-3" />
                <span>{currentEditCount}/{MAX_EDITS_ALLOWED} Edit</span>
              </span>
            </div>
          </div>

          {/* Access Control & Permissions Banner */}
          {accessDenialReason && (
            <div className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
              isPeriodLocked
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/70 text-amber-950 dark:text-amber-200'
                : isGuestMode
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/60 text-sky-900 dark:text-sky-200'
                : isLimitReached
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200'
                : !hasVerificationAccess
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                : 'bg-zinc-100 dark:bg-zinc-800/70 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
            }`}>
              {isPeriodLocked ? (
                <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              ) : isGuestMode ? (
                <Eye className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              ) : isLimitReached ? (
                <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              ) : !hasVerificationAccess ? (
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <Lock className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
              )}
              <div>
                <span className="font-bold block text-[11px]">
                  {isPeriodLocked
                    ? `Arsip Terkunci Permanen (${LOCKED_PERIOD_LABEL})`
                    : isGuestMode
                    ? 'Mode Tamu (Read-Only)'
                    : isLimitReached
                    ? 'Batas Kuota Pengeditan Tercapai'
                    : !hasVerificationAccess
                    ? 'Akses Verifikator Diperlukan'
                    : 'Presensi Terkunci (Non-Sales)'}
                </span>
                <span className="text-[10px] leading-relaxed">
                  {accessDenialReason}
                </span>
              </div>
            </div>
          )}

          {canEdit && (
            <div className="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <div>
                  <span className="font-bold text-[11px] block">
                    Akses Verifikator Presensi Aktif
                  </span>
                  <span className="text-[10px] text-blue-700 dark:text-blue-300">
                    {isSalesEmployee
                      ? `Karyawan Sales · Sisa kuota edit: ${remainingEdits} kali`
                      : `Data kehadiran kosong dapat diisi · Sisa kuota edit: ${remainingEdits} kali`}
                  </span>
                </div>
              </div>

              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Presensi ({remainingEdits}x)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 text-zinc-800 dark:text-zinc-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  Batal
                </button>
              )}
            </div>
          )}

          {/* Success Notification */}
          {saveSuccess && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-xl flex items-center gap-2 text-xs font-semibold animate-in fade-in duration-150">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Data presensi berhasil diperbarui! (Sisa kuota edit: {Math.max(0, MAX_EDITS_ALLOWED - (currentEditCount + 1))} kali).</span>
            </div>
          )}

          {/* READ-ONLY VIEW (When not editing) */}
          {!isEditing ? (
            <>
              {/* Status Badge Strip */}
              <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <span className="font-semibold text-zinc-600 dark:text-zinc-400">Status Kehadiran:</span>
                <span
                  className={`px-3 py-1 rounded-lg font-mono font-bold text-xs ${
                    cell.statusCode === 'H'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : cell.statusCode === 'X'
                      ? 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                      : cell.statusCode === '-'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                  }`}
                >
                  {cell.label}
                </span>
              </div>

              {/* Mode Kehadiran Badge */}
              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <span className="font-semibold text-zinc-600 dark:text-zinc-400">Mode Kehadiran:</span>
                <span className={`px-2.5 py-1 rounded-lg font-semibold text-xs flex items-center gap-1.5 ${
                  workType === 'Visit Customer'
                    ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                    : workType === 'WFH'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                }`}>
                  {workType === 'Visit Customer' && <Briefcase className="w-3.5 h-3.5" />}
                  {workType === 'WFH' && <Home className="w-3.5 h-3.5" />}
                  {workType === 'WFO' && <Building className="w-3.5 h-3.5" />}
                  <span>{workType}</span>
                </span>
              </div>

              {/* Customer Visit Details if present */}
              {customerName && (
                <div className="p-3 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/50 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-purple-900 dark:text-purple-200 font-semibold">
                    <Briefcase className="w-3.5 h-3.5 text-purple-600" />
                    <span>Detail Kunjungan Pelanggan (Sales Visit):</span>
                  </div>
                  <div className="text-[11px] space-y-0.5 text-purple-900 dark:text-purple-300">
                    <p><span className="font-semibold">Klien:</span> {customerName}</p>
                    {customerAddress && <p><span className="font-semibold">Alamat:</span> {customerAddress}</p>}
                  </div>
                </div>
              )}

              {/* Time & Duration Grid */}
              <div className="grid grid-cols-2 gap-2.5 font-mono">
                <div className="p-3 bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <span className="text-[10px] text-zinc-500 block uppercase font-bold">Jam Masuk</span>
                  <p className="text-base font-black text-zinc-900 dark:text-white mt-0.5">
                    {cell.checkInTime ? `${cell.checkInTime.substring(0, 5)} WIB` : '-'}
                  </p>
                </div>

                <div className="p-3 bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <span className="text-[10px] text-zinc-500 block uppercase font-bold">Jam Pulang</span>
                  <p className="text-base font-black text-zinc-900 dark:text-white mt-0.5">
                    {cell.checkOutTime ? `${cell.checkOutTime.substring(0, 5)} WIB` : '-'}
                  </p>
                  <span className="text-[10px] text-zinc-500 block mt-0.5">
                    {cell.workHours > 0 ? `${cell.workHours} Jam Kerja` : '-'}
                  </span>
                </div>
              </div>

              {/* Location & Policy */}
              <div className="p-3 bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-1.5">
                <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-semibold">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>Lokasi & Catatan Presensi:</span>
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {cell.notes || (cell.statusCode === '-' ? 'Belum ada data rekaman presensi pada hari ini.' : `Presensi WFO Kantor PT Titus Tekform Indonesia (${employee.office || 'Tekno'})`)}
                </p>
              </div>

              {/* Audit Trail Note if edited before */}
              {existingRecord?.lastEditedAt && (
                <div className="p-2.5 bg-zinc-100 dark:bg-zinc-800/80 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400 font-mono">
                  <span>Terakhir diubah: {existingRecord.lastEditedBy || 'Verifikator'}</span>
                  <span>{new Date(existingRecord.lastEditedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              )}
            </>
          ) : (
            /* EDIT FORM VIEW */
            <div className="space-y-4 pt-1 animate-in fade-in duration-150">
              {/* Notice of Quota Consumption */}
              <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="text-[11px]">
                  Pengubahan ke-<strong>{currentEditCount + 1}</strong> dari maksimal <strong>{MAX_EDITS_ALLOWED}</strong> kali yang diizinkan oleh sistem verifikasi.
                </span>
              </div>

              {/* 1. Mode Kehadiran Selection */}
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  1. Mode / Lokasi Kehadiran
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setWorkType('WFO')}
                    className={`p-2 rounded-lg border text-center transition-all cursor-pointer font-semibold ${
                      workType === 'WFO'
                        ? 'border-blue-600 bg-blue-50 text-blue-900 dark:bg-blue-950 dark:text-blue-200 ring-2 ring-blue-500/40'
                        : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    WFO (Kantor)
                  </button>

                  <button
                    type="button"
                    onClick={() => setWorkType('WFH')}
                    className={`p-2 rounded-lg border text-center transition-all cursor-pointer font-semibold ${
                      workType === 'WFH'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-500/40'
                        : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    WFH (Remote)
                  </button>

                  <button
                    type="button"
                    onClick={() => setWorkType('Visit Customer')}
                    className={`p-2 rounded-lg border text-center transition-all cursor-pointer font-semibold ${
                      workType === 'Visit Customer'
                        ? 'border-purple-600 bg-purple-50 text-purple-900 dark:bg-purple-950 dark:text-purple-200 ring-2 ring-purple-500/40'
                        : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    Visit Customer
                  </button>
                </div>
              </div>

              {/* Sub-fields for Visit Customer */}
              {workType === 'Visit Customer' && (
                <div className="p-3 bg-purple-50/60 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 rounded-xl space-y-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-purple-950 dark:text-purple-200 mb-1">
                      Nama Perusahaan / Klien yang Dikunjungi <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Contoh: PT Bangun Mandiri Jaya"
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-purple-200 dark:border-purple-800 rounded-lg text-xs text-zinc-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-purple-950 dark:text-purple-200 mb-1">
                      Lokasi / Alamat Kunjungan
                    </label>
                    <input
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="Contoh: Kawasan Industri Jababeka, Cikarang"
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-purple-200 dark:border-purple-800 rounded-lg text-xs text-zinc-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {/* 2. Status Kehadiran Dropdown */}
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  2. Status Kehadiran
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-semibold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="tepat_waktu">H - Hadir WFO</option>
                  <option value="izin">I - Izin Resmi</option>
                  <option value="cuti">C - Cuti Tahunan</option>
                  <option value="sakit">S - Sakit</option>
                  <option value="alpha">A - Alpa (Tanpa Keterangan)</option>
                </select>
              </div>

              {/* 3. Waktu Jam Masuk & Jam Pulang */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Jam Masuk (HH:mm)
                  </label>
                  <input
                    type="time"
                    value={checkInTime}
                    onChange={(e) => handleCheckInChange(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-mono text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Jam Pulang (HH:mm)
                  </label>
                  <input
                    type="time"
                    value={checkOutTime}
                    onChange={(e) => handleCheckOutChange(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-mono text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* 4. Total Jam Kerja */}
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Total Jam Kerja
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={workHours}
                  onChange={(e) => setWorkHours(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-mono text-zinc-900 dark:text-white"
                />
              </div>

              {/* 5. Catatan / Alasan Penyesuaian */}
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Catatan / Keterangan Penyesuaian
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Keterangan verifikasi presensi (misal: Meeting klien di Cikarang, revisi jam hadir oleh HR)"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              {/* Save & Cancel Action Buttons */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan Perubahan (Sisa kuota: {remainingEdits - 1}x lagi)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="py-2 px-3 bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 text-zinc-800 dark:text-zinc-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-zinc-50 dark:bg-[#111620] border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
          {onOpenEmployeeCalendar && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenEmployeeCalendar(employee);
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Buka Kalender Karyawan</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-4 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors cursor-pointer shadow-2xs"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
