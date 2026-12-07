import { CompanySettings, Employee, AttendanceRecord, LeaveRequest } from '../types';
import { toISODateString, getIndonesianDayName, calculateWorkHours } from '../utils/dateUtils';
import { getLockedArchiveRecords, isLockedMonth } from '../utils/attendanceLockUtils';

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'PT Titus Tekform Indonesia',
  officeAddress: 'Taman Tekno Blok L2 No. 6-7',
  officeCoordinates: {
    lat: -6.3475,
    lng: 106.6710,
  },
  geofenceRadiusMeters: 150,
  workDays: [1, 2, 3, 4, 5], // 1=Senin, 2=Selasa, 3=Rabu, 4=Kamis, 5=Jumat
  workDaysNames: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
  schedule: {
    checkInStart: '06:30',
    checkInTarget: '08:30',
    checkOutTarget: '17:00',
    fridayCheckOutTarget: '17:00',
    breakTime: '12:00 - 13:00',
    fridayBreakTime: '11:45 - 13:00 (Sholat Jumat)',
  },
  allowWFH: false,
  requireSelfie: false,
};

// 16 Karyawan PT Titus Tekform Indonesia dari berkas CSV
export const INITIAL_EMPLOYEES: Employee[] = [
  {
    id: 'emp-1',
    nip: '',
    name: 'Maria Paola',
    email: 'maria.paola@titusindo.com',
    department: 'General',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-01-15',
  },
  {
    id: 'emp-2',
    nip: '',
    name: 'Sih Mulyadi',
    email: 'sih.mulyadi@titusindo.com',
    department: 'Logstic/WO',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-02-01',
  },
  {
    id: 'emp-3',
    nip: '',
    name: 'Nia Kurniasih',
    email: 'nia.kurniasih@titusindo.com',
    department: 'General',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-03-10',
  },
  {
    id: 'emp-4',
    nip: '',
    name: 'Dwi Sulistyowati',
    email: 'dwi.sulistyowati@titusindo.com',
    department: 'General',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-04-05',
  },
  {
    id: 'emp-5',
    nip: '',
    name: 'Rustam',
    email: 'rustam@titusindo.com',
    department: 'General',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-05-12',
  },
  {
    id: 'emp-6',
    nip: '',
    name: 'Mario',
    email: 'mario.hosen@titusindo.com',
    department: 'General',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-01-15',
  },
  {
    id: 'emp-7',
    nip: '',
    name: 'Wardhana',
    email: 'wardhana@titusindo.com',
    department: 'General',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-06-01',
  },
  {
    id: 'emp-8',
    nip: '',
    name: 'Asri',
    email: 'asri@titusindo.com',
    department: 'General',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-07-15',
  },
  {
    id: 'emp-9',
    nip: '',
    name: 'Akbar',
    email: 'akbar@titusindo.com',
    department: 'Sales',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-08-01',
  },
  {
    id: 'emp-10',
    nip: '',
    name: 'Alexius Listiono',
    email: 'alexius.listiono@titusindo.com',
    department: 'Sales',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-08-15',
  },
  {
    id: 'emp-11',
    nip: '',
    name: 'Rahadi Ario',
    email: 'rahadi.ario@titusindo.com',
    department: 'Sales',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-09-01',
  },
  {
    id: 'emp-12',
    nip: '',
    name: 'Peri',
    email: 'peri@titusindo.com',
    department: 'Logstic/WO',
    role: 'Staff',
    office: 'Tekno',
    avatar: '',
    active: true,
    joinDate: '2023-09-15',
  },
  {
    id: 'emp-13',
    nip: '',
    name: 'Rizky',
    email: 'rizky@titusindo.com',
    department: 'Sales',
    role: 'Staff',
    office: 'Semarang',
    avatar: '',
    active: true,
    joinDate: '2023-10-01',
  },
  {
    id: 'emp-14',
    nip: '',
    name: 'Andreas Buntoro',
    email: 'andreas.buntoro@titusindo.com',
    department: 'Sales',
    role: 'Staff',
    office: 'Surabaya',
    avatar: '',
    active: true,
    joinDate: '2023-10-15',
  },
  {
    id: 'emp-15',
    nip: '',
    name: 'Luluk',
    email: 'luluk@titusindo.com',
    department: 'General',
    role: 'Staff',
    office: 'Surabaya',
    avatar: '',
    active: true,
    joinDate: '2023-11-01',
  },
  {
    id: 'emp-16',
    nip: '',
    name: 'Taufik',
    email: 'taufik@titusindo.com',
    department: 'Logstic/WO',
    role: 'Staff',
    office: 'Surabaya',
    avatar: '',
    active: true,
    joinDate: '2023-11-15',
  },
];

// Helper to generate attendance data with locked April–November 2026 + open months (Desember 2026 – Maret 2027)
export function getInitialAttendanceData(): AttendanceRecord[] {
  // April–November 2026 (terkunci permanen)
  const records: AttendanceRecord[] = [
    ...getLockedArchiveRecords(),
  ];
  
  // Waktu kehadiran realistis
  const realisticCheckIns = [
    '08:14:20',
    '08:22:45',
    '08:29:10',
    '08:34:55',
    '08:42:30',
    '08:49:15',
    '08:55:40',
    '09:04:12',
    '09:12:35',
    '09:16:50',
    '08:18:05',
    '08:26:18',
  ];
  const realisticCheckOuts = [
    '17:08:10',
    '17:12:35',
    '17:15:20',
    '17:18:40',
    '17:22:45',
    '17:25:00',
    '17:30:15',
    '17:42:10',
  ];

  // Periode 4 bulan berikutnya (Desember 2026 – Maret 2027) untuk rekap tahunan
  const remainingMonths = [
    { year: 2026, month: 12, days: [7, 10, 15, 18, 22] }, // Desember 2026
    { year: 2027, month: 1, days: [5, 8, 12, 15, 20] },   // Januari 2027
    { year: 2027, month: 2, days: [9, 12, 16, 19, 23] },  // Februari 2027
    { year: 2027, month: 3, days: [8, 11, 15, 18, 23] },  // Maret 2027
  ];

  let counter = 0;
  INITIAL_EMPLOYEES.forEach((emp, empIdx) => {
    const officeAddr = emp.office === 'Semarang' 
      ? 'Kantor Cabang Semarang, PT Titus Tekform Indonesia' 
      : emp.office === 'Surabaya' 
      ? 'Kantor Cabang Surabaya, PT Titus Tekform Indonesia' 
      : 'Kantor PT Titus Tekform Indonesia, Taman Tekno Blok L2 No. 6-7';
    
    const lat = emp.office === 'Semarang' ? -6.9932 : emp.office === 'Surabaya' ? -7.2575 : -6.3475;
    const lng = emp.office === 'Semarang' ? 110.4203 : emp.office === 'Surabaya' ? 112.7521 : 106.6710;

    remainingMonths.forEach(({ year, month, days }) => {
      days.forEach((day) => {
        const d = new Date(year, month - 1, day);
        const dayName = getIndonesianDayName(d);
        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const inTime = realisticCheckIns[(counter + empIdx * 3) % realisticCheckIns.length];
        const outTime = realisticCheckOuts[(counter + empIdx) % realisticCheckOuts.length];
        const status = 'tepat_waktu' as const;
        const workHours = calculateWorkHours(inTime, outTime);

        records.push({
          id: `rec-${dateStr}-${emp.id}`,
          employeeId: emp.id,
          employeeNip: '',
          employeeName: emp.name,
          department: emp.department,
          office: emp.office || 'Tekno',
          date: dateStr,
          dayName,
          checkInTime: inTime,
          checkOutTime: outTime,
          status,
          workHours: workHours > 0 ? workHours : 8.0,
          workType: 'WFO',
          location: {
            lat,
            lng,
            address: officeAddr,
            distanceToOffice: 15 + (empIdx % 5),
            withinRadius: true,
          },
          notes: `Hadir WFO (Masuk ${inTime.substring(0, 5)} WIB)`,
        });
        counter++;
      });
    });
  });

  return records;
}

const DEFAULT_LEAVE_REASON: Record<'cuti' | 'sakit' | 'izin', string> = {
  cuti: 'C - Cuti Tahunan (Tercatat pada data absensi)',
  sakit: 'S - Sakit (Tercatat pada data absensi)',
  izin: 'I - Izin Resmi (Tercatat pada data absensi)',
};

export function buildLeaveRequestsFromAttendance(records: AttendanceRecord[]): LeaveRequest[] {
  return records
    .filter(
      (rec): rec is AttendanceRecord & { status: 'cuti' | 'sakit' | 'izin' } =>
        rec.status === 'cuti' || rec.status === 'sakit' || rec.status === 'izin'
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.employeeName.localeCompare(b.employeeName))
    .map((rec) => {
      const cleanNote = rec.notes?.trim() || '';
      const isGenericNote =
        !cleanNote ||
        cleanNote === 'Cuti Tahunan' ||
        cleanNote === 'Sakit' ||
        cleanNote === 'Izin Resmi';

      return {
        id: `leave-att-${rec.date}-${rec.employeeId}`,
        employeeId: rec.employeeId,
        employeeName: rec.employeeName,
        department: rec.department,
        type: rec.status,
        startDate: rec.date,
        endDate: rec.date,
        totalWorkDays: 1,
        reason: isGenericNote ? DEFAULT_LEAVE_REASON[rec.status] : cleanNote,
        status: 'disetujui',
        submittedAt: `${rec.date} 08:30:00`,
        reviewedBy: isLockedMonth(rec.date)
          ? 'Arsip Presensi Terkunci (Apr–Nov 2026)'
          : 'Data Presensi Harian',
        reviewedAt: `${rec.date} 09:00:00`,
      };
    });
}

export const INITIAL_LEAVE_REQUESTS: LeaveRequest[] = buildLeaveRequestsFromAttendance(
  getLockedArchiveRecords()
);
