export type AttendanceStatus = 
  | 'tepat_waktu' 
  | 'izin' 
  | 'sakit' 
  | 'cuti' 
  | 'alpha';

export type WorkType = 'WFO' | 'WFH' | 'Visit Customer';

export type LeaveType = 'cuti' | 'sakit' | 'izin';
export type LeaveStatus = 'menunggu' | 'disetujui' | 'ditolak';

export interface Employee {
  id: string;
  nip?: string;
  name: string;
  email: string;
  department: string;
  role: string;
  office?: string; // Tekno, Semarang, Surabaya
  avatar: string;
  active: boolean;
  joinDate: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeNip?: string;
  employeeName: string;
  department: string;
  office?: string;
  date: string; // YYYY-MM-DD
  dayName: 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu' | 'Minggu';
  checkInTime: string | null; // HH:mm:ss
  checkOutTime: string | null; // HH:mm:ss
  status: AttendanceStatus;
  workHours: number; // e.g. 8.5
  workType: WorkType;
  customerName?: string;
  customerAddress?: string;
  editCount?: number; // Maksimal 2 kali pengubahan
  lastEditedBy?: string;
  lastEditedAt?: string;
  location: {
    lat: number;
    lng: number;
    address: string;
    distanceToOffice: number; // in meters
    withinRadius: boolean;
  };
  photoSnapshot?: string; // base64 or SVG data URL
  notes?: string;
  isWeekend?: boolean;
  locked?: boolean;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  totalWorkDays: number;
  reason: string;
  status: LeaveStatus;
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface CompanySettings {
  companyName: string;
  officeAddress: string;
  officeCoordinates: {
    lat: number;
    lng: number;
  };
  geofenceRadiusMeters: number;
  workDays: number[]; // 1 = Senin, 2 = Selasa, 3 = Rabu, 4 = Kamis, 5 = Jumat (0 = Minggu, 6 = Sabtu)
  workDaysNames: string[];
  schedule: {
    checkInStart: string; // "06:30"
    checkInTarget: string; // "08:00"
    checkOutTarget: string; // "17:00"
    fridayCheckOutTarget: string; // "17:00"
    breakTime: string; // "12:00 - 13:00"
    fridayBreakTime: string; // "11:30 - 13:00 (Sholat Jumat)"
  };
  allowWFH: boolean;
  requireSelfie: boolean;
}
