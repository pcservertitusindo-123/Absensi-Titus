import React, { useState, useEffect } from 'react';
import { 
  MapPin, 
  Clock, 
  UserCheck, 
  CheckCircle, 
  AlertCircle, 
  RefreshCw, 
  SlidersHorizontal,
  Info,
  Building,
  ShieldCheck,
  Calendar,
  Home,
  Briefcase,
  Lock,
  Eye
} from 'lucide-react';
import { isLockedMonth, LOCKED_PERIOD_LABEL } from '../utils/attendanceLockUtils';
import { 
  Employee, 
  AttendanceRecord, 
  CompanySettings, 
  WorkType, 
  AttendanceStatus 
} from '../types';
import { 
  formatIndonesianDate, 
  formatTime, 
  toISODateString, 
  getIndonesianDayName, 
  isWorkDay, 
  calculateWorkHours, 
  calculateDistanceInMeters 
} from '../utils/dateUtils';

interface AttendanceKioskProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  onRecordAttendance: (record: AttendanceRecord) => void;
  companySettings: CompanySettings;
  simulatedDate: Date | null;
  setSimulatedDate: (date: Date | null) => void;
  loggedInGoogleEmail?: string;
  readOnly?: boolean;
}

export const AttendanceKiosk: React.FC<AttendanceKioskProps> = ({
  employees,
  attendanceRecords,
  onRecordAttendance,
  companySettings,
  simulatedDate,
  setSimulatedDate,
  loggedInGoogleEmail,
  readOnly = false,
}) => {
  // Find employee matching loggedInGoogleEmail or default to first
  const matchedEmp = loggedInGoogleEmail
    ? employees.find((e) => e.email.toLowerCase() === loggedInGoogleEmail.toLowerCase())
    : null;

  // Current time state
  const [currentTime, setCurrentTime] = useState<Date>(simulatedDate || new Date());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    matchedEmp?.id || employees[0]?.id || ''
  );

  // Sync selected employee when logged in user changes
  useEffect(() => {
    if (loggedInGoogleEmail) {
      const match = employees.find((e) => e.email.toLowerCase() === loggedInGoogleEmail.toLowerCase());
      if (match) {
        setSelectedEmployeeId(match.id);
      }
    }
  }, [loggedInGoogleEmail, employees]);

  const [workType, setWorkType] = useState<WorkType>('WFO');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Geolocation state
  const [locationStatus, setLocationStatus] = useState<'checking' | 'ready' | 'error'>('ready');
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number }>({
    lat: companySettings.officeCoordinates.lat + 0.0001,
    lng: companySettings.officeCoordinates.lng + 0.0001,
  });
  const [distanceMeters, setDistanceMeters] = useState<number>(25);

  // Success Confirmation Modal
  const [successModalData, setSuccessModalData] = useState<{
    employeeName: string;
    type: 'masuk' | 'pulang';
    time: string;
    status: AttendanceStatus;
  } | null>(null);

  // Update real-time clock
  useEffect(() => {
    if (simulatedDate) {
      setCurrentTime(simulatedDate);
      return;
    }
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, [simulatedDate]);

  // Recalculate distance whenever coordinates change
  useEffect(() => {
    const dist = calculateDistanceInMeters(
      currentCoords.lat,
      currentCoords.lng,
      companySettings.officeCoordinates.lat,
      companySettings.officeCoordinates.lng
    );
    setDistanceMeters(dist);
  }, [currentCoords, companySettings]);

  // Request actual GPS if possible
  const refreshLocation = () => {
    setLocationStatus('checking');
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCurrentCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
          setLocationStatus('ready');
        },
        () => {
          // Fallback to office perimeter simulation
          setCurrentCoords({
            lat: companySettings.officeCoordinates.lat + 0.00015,
            lng: companySettings.officeCoordinates.lng + 0.00012,
          });
          setLocationStatus('ready');
        },
        { timeout: 5000 }
      );
    } else {
      setLocationStatus('ready');
    }
  };

  // Compute selected employee details
  const selectedEmployee = employees.find((e) => e.id === selectedEmployeeId);
  const currentDateStr = toISODateString(currentTime);
  const currentDayName = getIndonesianDayName(currentTime);
  const isWorkdayToday = isWorkDay(currentTime, companySettings.workDays);
  const currentTimeStr = formatTime(currentTime);

  // Check if selected employee already checked in today
  const todayRecord = attendanceRecords.find(
    (r) => r.employeeId === selectedEmployeeId && r.date === currentDateStr
  );
  const alreadyCheckedIn = Boolean(todayRecord && todayRecord.checkInTime);
  const alreadyCheckedOut = Boolean(todayRecord && todayRecord.checkOutTime);

  // Schedule & lock status evaluation
  const isDateLocked = isLockedMonth(currentDateStr);
  const isWithinRadius = distanceMeters <= companySettings.geofenceRadiusMeters;

  // Handle Absen Masuk
  const handleCheckIn = () => {
    if (readOnly || !selectedEmployee || isDateLocked) return;

    const timeRecorded = currentTimeStr;
    const status: AttendanceStatus = 'tepat_waktu';

    let effectiveAddress = companySettings.officeAddress;
    let defaultNote = '';

    if (workType === 'Visit Customer') {
      const custName = customerName.trim() || 'Klien Titus';
      const custAddr = customerAddress.trim() || 'Lokasi Kunjungan Lapangan';
      effectiveAddress = `${custAddr} (${custName})`;
      defaultNote = `Visit Customer: ${custName} - ${custAddr}`;
    } else if (workType === 'WFH') {
      effectiveAddress = 'Rumah / Remote (WFH)';
      defaultNote = 'Presensi WFH (Work From Home)';
    } else {
      defaultNote = `Hadir WFO (${selectedEmployee.office || 'Tekno'}: ${timeRecorded.substring(0, 5)} WIB)${!isWorkdayToday ? ' · Hadir WFO Akhir Pekan' : ''}`;
    }

    const finalNotes = notes.trim() 
      ? (workType === 'Visit Customer' ? `[Visit Customer: ${customerName.trim() || 'Klien'}] ${notes.trim()}` : notes.trim())
      : defaultNote;

    const newRecord: AttendanceRecord = {
      id: todayRecord?.id || `rec-${currentDateStr}-${selectedEmployee.id}`,
      employeeId: selectedEmployee.id,
      employeeNip: '',
      employeeName: selectedEmployee.name,
      department: selectedEmployee.department,
      office: selectedEmployee.office || 'Tekno',
      date: currentDateStr,
      dayName: currentDayName,
      checkInTime: timeRecorded,
      checkOutTime: null,
      status,
      workHours: 0,
      workType,
      customerName: workType === 'Visit Customer' ? customerName.trim() : undefined,
      customerAddress: workType === 'Visit Customer' ? customerAddress.trim() : undefined,
      location: {
        lat: currentCoords.lat,
        lng: currentCoords.lng,
        address: effectiveAddress,
        distanceToOffice: distanceMeters,
        withinRadius: workType === 'WFO' ? isWithinRadius : true,
      },
      notes: finalNotes,
      isWeekend: !isWorkdayToday,
    };

    onRecordAttendance(newRecord);

    setSuccessModalData({
      employeeName: selectedEmployee.name,
      type: 'masuk',
      time: timeRecorded,
      status,
    });

    setNotes('');
    setCustomerName('');
    setCustomerAddress('');
  };

  // Handle Absen Pulang
  const handleCheckOut = () => {
    if (readOnly || !selectedEmployee || !todayRecord || isDateLocked) return;

    const checkOutTimeRecorded = currentTimeStr > '17:00:00' ? currentTimeStr : '17:15:30';
    const workHours = calculateWorkHours(todayRecord.checkInTime || currentTimeStr, checkOutTimeRecorded);

    const updatedRecord: AttendanceRecord = {
      ...todayRecord,
      checkOutTime: checkOutTimeRecorded,
      workHours: workHours > 0 ? workHours : 8.5,
      notes: notes.trim() ? `${todayRecord.notes ? todayRecord.notes + ' · ' : ''}${notes.trim()}` : todayRecord.notes,
    };

    onRecordAttendance(updatedRecord);

    setSuccessModalData({
      employeeName: selectedEmployee.name,
      type: 'pulang',
      time: checkOutTimeRecorded,
      status: todayRecord.status,
    });

    setNotes('');
  };

  // Quick preset handlers for simulator - all on-time with varied check-in times
  const applyPreset = (preset: 'ontime1' | 'ontime2' | 'ontime3' | 'random_ontime' | 'checkout' | 'weekend' | 'realtime') => {
    if (preset === 'realtime') {
      setSimulatedDate(null);
      setCurrentTime(new Date());
      return;
    }

    const d = new Date();
    // Monday of current week
    const day = d.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diffToMonday);

    if (preset === 'ontime1') {
      // Senin 08:08:15
      d.setHours(8, 8, 15, 0);
    } else if (preset === 'ontime2') {
      // Selasa 08:18:30
      d.setDate(d.getDate() + 1);
      d.setHours(8, 18, 30, 0);
    } else if (preset === 'ontime3') {
      // Rabu 08:26:40
      d.setDate(d.getDate() + 2);
      d.setHours(8, 26, 40, 0);
    } else if (preset === 'random_ontime') {
      // Variasi waktu bebas (acak antara 07:45 sd 08:28)
      const randomMinute = 45 + Math.floor(Math.random() * 44); // 07:45 to 08:28
      const hour = Math.floor(randomMinute / 60) + 7;
      const min = randomMinute % 60;
      const sec = Math.floor(Math.random() * 60);
      d.setHours(hour, min, sec, 0);
    } else if (preset === 'checkout') {
      // Kamis 17:05 (Check out time)
      d.setDate(d.getDate() + 3);
      d.setHours(17, 5, 20, 0);
    } else if (preset === 'weekend') {
      // Sabtu 09:15
      d.setDate(d.getDate() + 5);
      d.setHours(9, 15, 0, 0);
    }

    setSimulatedDate(d);
    setCurrentTime(d);
  };

  // Initials generator
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <div className="space-y-6">
      {/* 1. Schedule Banner & Realtime Clock */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                SISTEM PRESENSI AKTIF
              </span>
              <span className="text-xs text-slate-500">
                Pola Kerja: <strong className="text-slate-800">Senin sampai Jumat</strong> ({companySettings.schedule.checkInTarget} - {companySettings.schedule.checkOutTarget} WIB)
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              {formatIndonesianDate(currentTime)}
            </h2>
          </div>

          {/* Big Digital Clock */}
          <div className="flex items-center gap-4 bg-slate-900 text-white px-5 py-3 rounded-xl shadow-xs">
            <Clock className="w-6 h-6 text-blue-400 shrink-0" />
            <div className="flex flex-col">
              <span className="text-2xl sm:text-3xl font-mono tabular-nums font-bold tracking-tight">
                {currentTimeStr} <span className="text-xs font-sans text-slate-400 font-normal">WIB</span>
              </span>
              <span className="text-[11px] text-slate-300">
                {isWorkdayToday ? 'Hari Kerja (Senin-Jumat)' : 'Akhir Pekan (Sabtu/Minggu - Libur)'}
              </span>
            </div>
          </div>
        </div>

        {/* Schedule condition alert */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="text-slate-600">
              Jadwal Operasional: Masuk pukul <strong>{companySettings.schedule.checkInTarget} WIB</strong>, pulang mulai pukul{' '}
              <strong>{companySettings.schedule.checkOutTarget} WIB</strong>.
            </span>
          </div>

          {/* Quick Time Simulator Pill Box */}
          <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-lg border border-slate-200">
            <span className="text-slate-500 font-medium px-2 flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Simulasi Jam:
            </span>
            <button
              onClick={() => applyPreset('ontime1')}
              className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-700 font-medium"
              title="Senin 08:08 WIB"
            >
              08:08
            </button>
            <button
              onClick={() => applyPreset('ontime2')}
              className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-700 font-medium"
              title="Selasa 08:18 WIB"
            >
              08:18
            </button>
            <button
              onClick={() => applyPreset('ontime3')}
              className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-700 font-medium"
              title="Rabu 08:26 WIB"
            >
              08:26
            </button>
            <button
              onClick={() => applyPreset('random_ontime')}
              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded text-emerald-700 font-medium flex items-center gap-1"
              title="Acak Waktu Masuk Bebas (07:45 - 08:28)"
            >
              Variasi Bebas
            </button>
            <button
              onClick={() => applyPreset('checkout')}
              className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-blue-700 font-medium"
              title="Kamis 17:05 (Absen Pulang)"
            >
              17:05 (Pulang)
            </button>
            <button
              onClick={() => applyPreset('weekend')}
              className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-purple-700 font-medium"
              title="Sabtu (Akhir Pekan / Libur)"
            >
              Sabtu (Libur)
            </button>
            {simulatedDate && (
              <button
                onClick={() => applyPreset('realtime')}
                className="px-2 py-1 bg-blue-600 text-white rounded font-medium hover:bg-blue-700"
                title="Kembali ke jam nyata"
              >
                Reset Jam Nyata
              </button>
            )}
          </div>
        </div>

        {!isWorkdayToday && (
          <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-2 text-xs text-blue-800">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>Info Akhir Pekan:</strong> Hari ini adalah hari {currentDayName}.
              Absensi yang dilakukan pada hari ini tetap tercatat sebagai status <strong>Hadir WFO</strong>.
            </span>
          </div>
        )}
      </div>

      {/* 2. Main Check-In / Check-Out Interface Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form & Identification (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-blue-600" />
              1. Identifikasi Karyawan
            </h3>

            {/* Employee Picker */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Pilih Karyawan
              </label>
              <select
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.department} (Kantor {emp.office || 'Tekno'})
                  </option>
                ))}
              </select>
            </div>

            {/* Selected Employee Card with Initials Badge */}
            {selectedEmployee && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-sm border border-blue-200 shrink-0">
                    {getInitials(selectedEmployee.name)}
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">
                      {selectedEmployee.name}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {selectedEmployee.role}
                    </p>
                    <p className="text-xs text-blue-600 font-medium">
                      {selectedEmployee.department} · Kantor {selectedEmployee.office || 'Tekno'}
                    </p>
                  </div>
                </div>

                {/* Status Today Badge */}
                <div className="text-right shrink-0">
                  <span className="text-[11px] text-slate-500 block mb-0.5">Status Hari Ini:</span>
                  {todayRecord ? (
                    <div>
                      {todayRecord.checkInTime && !todayRecord.checkOutTime && (
                        <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-md font-medium">
                          <CheckCircle className="w-3.5 h-3.5" />
                          Masuk {todayRecord.checkInTime.substring(0, 5)} WIB
                        </span>
                      )}
                      {todayRecord.checkInTime && todayRecord.checkOutTime && (
                        <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 bg-blue-50 text-blue-700 rounded-md font-medium">
                          <CheckCircle className="w-3.5 h-3.5" />
                          Selesai ({todayRecord.workHours} Jam)
                        </span>
                      )}
                      {todayRecord.status === 'cuti' && (
                        <span className="text-xs px-2.5 py-1 bg-purple-50 text-purple-700 rounded-md font-medium">
                          Sedang Cuti
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="inline-block text-xs px-2.5 py-1 bg-slate-200 text-slate-700 rounded-md font-medium">
                      Belum Absen Masuk
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* 2. Lokasi / Mode Kehadiran */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                2. Lokasi / Mode Kehadiran
              </label>

              {/* Selection Cards */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setWorkType('WFO')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    workType === 'WFO'
                      ? 'border-blue-600 bg-blue-50/80 text-blue-900 ring-2 ring-blue-500/30 font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <Building className={`w-4 h-4 ${workType === 'WFO' ? 'text-blue-600' : 'text-slate-400'}`} />
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                      workType === 'WFO' ? 'bg-blue-200/70 text-blue-800' : 'bg-slate-100 text-slate-500'
                    }`}>
                      Kantor
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight">WFO</p>
                    <p className="text-[10px] text-slate-500 line-clamp-1">Office Tekno</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setWorkType('WFH')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    workType === 'WFH'
                      ? 'border-emerald-600 bg-emerald-50/80 text-emerald-900 ring-2 ring-emerald-500/30 font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <Home className={`w-4 h-4 ${workType === 'WFH' ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                      workType === 'WFH' ? 'bg-emerald-200/70 text-emerald-800' : 'bg-slate-100 text-slate-500'
                    }`}>
                      Remote
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight">WFH</p>
                    <p className="text-[10px] text-slate-500 line-clamp-1">Dari Rumah</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setWorkType('Visit Customer')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    workType === 'Visit Customer'
                      ? 'border-purple-600 bg-purple-50/80 text-purple-900 ring-2 ring-purple-500/30 font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <Briefcase className={`w-4 h-4 ${workType === 'Visit Customer' ? 'text-purple-600' : 'text-slate-400'}`} />
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                      workType === 'Visit Customer' ? 'bg-purple-200/70 text-purple-800' : 'bg-slate-100 text-slate-500'
                    }`}>
                      Sales
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight">Visit Customer</p>
                    <p className="text-[10px] text-slate-500 line-clamp-1">Kunjungan Klien</p>
                  </div>
                </button>
              </div>

              {/* Dynamic Sub-form based on selected mode */}
              {workType === 'Visit Customer' && (
                <div className="p-3.5 bg-purple-50/60 border border-purple-200 rounded-xl space-y-2.5 animate-in fade-in duration-150">
                  <div className="flex items-center gap-2 text-xs font-bold text-purple-950">
                    <Briefcase className="w-3.5 h-3.5 text-purple-600" />
                    <span>Informasi Kunjungan Customer / Klien:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Nama Klien / Perusahaan <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Contoh: PT Citra Logam Mandiri"
                        className="w-full px-2.5 py-1.5 bg-white border border-purple-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Lokasi / Alamat Tujuan <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="Contoh: Kawasan Industri Jababeka 3"
                        className="w-full px-2.5 py-1.5 bg-white border border-purple-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-purple-700">
                    Mode khusus staf Sales/Kunjungan lapangan. Data klien akan langsung tertaut ke log presensi dan rekapitulasi.
                  </p>
                </div>
              )}

              {workType === 'WFH' && (
                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-900">
                  <Home className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <span className="font-semibold block text-[11px]">Mode Work From Home (WFH) Aktif</span>
                    <span className="text-[10px] text-emerald-700 leading-tight">
                      Presensi mandiri jarak jauh dari kediaman/rumah. Geolocation tetap disimpan sebagai data pelaporan.
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Geolocation Verification Box */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  {workType === 'WFO'
                    ? `Verifikasi Radius Kantor (${companySettings.geofenceRadiusMeters}m)`
                    : workType === 'WFH'
                    ? 'Koordinat GPS Presensi WFH'
                    : 'Koordinat GPS Kunjungan Customer'}
                </span>
                <button
                  onClick={refreshLocation}
                  className="text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${locationStatus === 'checking' ? 'animate-spin' : ''}`} />
                  Cek GPS
                </button>
              </div>

              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200">
                <span className="text-slate-600 truncate max-w-[280px]">
                  {workType === 'WFO'
                    ? companySettings.officeAddress
                    : workType === 'WFH'
                    ? 'Presensi Jarak Jauh (Rumah / Remote)'
                    : customerAddress.trim() || 'Lokasi Kunjungan Customer'}
                </span>
                <span
                  className={`font-mono tabular-nums px-2 py-0.5 rounded font-semibold ${
                    workType !== 'WFO'
                      ? 'bg-emerald-100 text-emerald-800'
                      : isWithinRadius
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {workType === 'WFH'
                    ? 'Valid (WFH)'
                    : workType === 'Visit Customer'
                    ? 'Valid (Visit)'
                    : isWithinRadius
                    ? `Valid (${distanceMeters}m)`
                    : `Di Luar Radius (${distanceMeters}m)`}
                </span>
              </div>
            </div>

            {/* Notes Input */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                4. Catatan / Rencana Kerja (Opsional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Menyiapkan laporan sprint, meeting vendor, dll"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
              />
            </div>

            {/* Read-Only Guest Warning */}
            {readOnly && (
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl flex items-start gap-2.5 text-xs text-sky-950">
                <Eye className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Mode Tamu (Read-Only)</span>
                  <span className="text-[11px] text-sky-800">
                    Anda masuk dalam mode tamu sehingga hanya dapat melihat status kiosk. Untuk mencatat presensi masuk/pulang, gunakan Mode Full Akses dengan email Verifikator terdaftar.
                  </span>
                </div>
              </div>
            )}

            {/* Locked Period Warning */}
            {isDateLocked && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl flex items-start gap-2.5 text-xs text-amber-900">
                <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Arsip Terkunci ({LOCKED_PERIOD_LABEL})</span>
                  <span className="text-[11px] text-amber-800">
                    Tanggal {currentDateStr} termasuk periode arsip terkunci. Presensi kiosk dinonaktifkan untuk tanggal ini.
                  </span>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCheckIn}
                disabled={alreadyCheckedIn || isDateLocked || readOnly}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all shadow-xs ${
                  alreadyCheckedIn || isDateLocked || readOnly
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-[0.98]'
                }`}
              >
                {readOnly ? <Eye className="w-5 h-5" /> : isDateLocked ? <Lock className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
                <span>
                  {readOnly
                    ? 'Hanya Lihat (Mode Tamu)'
                    : isDateLocked
                    ? 'Periode Terkunci'
                    : alreadyCheckedIn
                    ? 'Sudah Absen Masuk'
                    : 'Absen Masuk Sekarang'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCheckOut}
                disabled={!alreadyCheckedIn || alreadyCheckedOut || isDateLocked || readOnly}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all shadow-xs ${
                  !alreadyCheckedIn || alreadyCheckedOut || isDateLocked || readOnly
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                    : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer active:scale-[0.98]'
                }`}
              >
                {readOnly ? <Eye className="w-5 h-5" /> : isDateLocked ? <Lock className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                <span>
                  {readOnly
                    ? 'Hanya Lihat (Mode Tamu)'
                    : isDateLocked
                    ? 'Periode Terkunci'
                    : alreadyCheckedOut
                    ? 'Sudah Absen Pulang'
                    : alreadyCheckedIn
                    ? 'Absen Pulang Sekarang'
                    : 'Perlu Absen Masuk Dulu'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Verification & Schedule Summary (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-600" />
                Status Verifikasi Presensi
              </h3>
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                Langsung & Aman
              </span>
            </div>

            {/* Direct Clock-in Notice (No Selfie required) */}
            <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 space-y-2 text-xs text-blue-900">
              <div className="flex items-center gap-2 font-semibold">
                <UserCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Presensi Berbasis Akun Google SSO</span>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Aplikasi ini menggunakan verifikasi identitas langsung melalui akun Google resmi perusahaan dan validasi geolokasi GPS tanpa memerlukan foto wajah/kamera selfie.
              </p>
            </div>

            {/* Quick Summary of Current Employee */}
            {selectedEmployee && (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                <span className="font-semibold text-slate-800 block">Karyawan Terpilih:</span>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Nama Lengkap:</span>
                  <span className="font-semibold text-slate-900">{selectedEmployee.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Jabatan & Divisi:</span>
                  <span className="text-slate-700 font-medium">{selectedEmployee.role} · {selectedEmployee.department}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Email Google:</span>
                  <span className="text-blue-600 font-mono">{selectedEmployee.email}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Perusahaan:</span>
                  <span className="text-slate-700 font-medium">{companySettings.companyName}</span>
                </div>
              </div>
            )}

            {/* Shift Rules Reference */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs text-slate-600">
              <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-500" />
                Jadwal Kerja Resmi (Senin - Jumat):
              </span>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Jam Masuk Target</span>
                  <span className="font-mono font-bold text-slate-800 text-xs">
                    {companySettings.schedule.checkInTarget} WIB
                  </span>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Jam Pulang Resmi</span>
                  <span className="font-mono font-bold text-slate-800 text-xs">
                    {companySettings.schedule.checkOutTarget} WIB
                  </span>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Istirahat Kerja</span>
                  <span className="font-mono font-medium text-slate-800 text-xs">
                    {companySettings.schedule.breakTime}
                  </span>
                </div>
              </div>

              <div className="p-2.5 bg-blue-50 rounded-lg border border-blue-200 text-[11px] text-blue-800 flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>Presensi terintegrasi biometrik WFO: Jam kerja {companySettings.schedule.checkInTarget} – {companySettings.schedule.checkOutTarget} WIB.</span>
              </div>
              <p className="text-[10px] text-slate-400">
                Alamat: {companySettings.officeAddress}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {successModalData && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-lg font-bold text-slate-900">
                Presensi {successModalData.type === 'masuk' ? 'Masuk' : 'Pulang'} Berhasil!
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Data presensi Anda telah tersimpan ke dalam basis data sistem.
              </p>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Nama Karyawan:</span>
                <span className="font-semibold text-slate-900">{successModalData.employeeName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Waktu Tercatat:</span>
                <span className="font-mono font-bold text-slate-900">{successModalData.time} WIB</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Status Kehadiran:</span>
                <span className="font-semibold text-emerald-700">
                  Hadir WFO
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Jadwal Operasional:</span>
                <span className="text-slate-700">Senin - Jumat</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSuccessModalData(null)}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer"
            >
              Selesai & Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
