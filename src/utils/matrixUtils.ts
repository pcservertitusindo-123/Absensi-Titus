import { AttendanceRecord, AttendanceStatus, Employee } from '../types';
import { PERIOD_MONTHS, INDONESIAN_DAYS } from './dateUtils';

export interface DayMatrixCell {
  day: number;
  dateStr: string;
  dayName: string;
  isWeekend: boolean;
  statusCode: 'H' | 'I' | 'C' | 'S' | 'A' | 'X' | '-';
  label: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  workHours: number;
  notes?: string;
  recordId?: string;
  editCount?: number;
}

export interface EmployeeMatrixRow {
  employee: Employee;
  days: DayMatrixCell[];
  totalH: number;
  totalMasuk: number;
  totalI: number;
  totalC: number;
  totalS: number;
  totalA: number;
  totalX: number;
  totalWorkHours: number;
  attendancePercent: number;
}

export interface MonthlySummaryReport {
  monthKey: string;
  monthLabel: string;
  year: number;
  monthIndex: number; // 0-indexed
  daysCount: number;
  workdaysCount: number;
  weekendCount: number;
  employeeCount: number;
  matrixRows: EmployeeMatrixRow[];
  totalH: number;
  totalMasuk: number;
  totalI: number;
  totalC: number;
  totalS: number;
  totalA: number;
  totalX: number;
  totalWorkHours: number;
  avgAttendancePercent: number;
}

/**
 * Computes full monthly matrix rows and division summary for a given month
 */
export function calculateMonthlyMatrix(
  monthKey: string,
  employees: Employee[],
  records: AttendanceRecord[]
): MonthlySummaryReport {
  const pm = PERIOD_MONTHS.find((m) => m.key === monthKey) || {
    key: monthKey,
    label: monthKey,
    shortLabel: monthKey,
    year: parseInt(monthKey.split('-')[0], 10) || 2026,
    monthIndex: (parseInt(monthKey.split('-')[1], 10) || 4) - 1,
  };

  const year = pm.year;
  const monthNum = pm.monthIndex + 1; // 1-indexed
  const daysCount = new Date(year, monthNum, 0).getDate();

  // Filter records for this month
  const monthRecords = records.filter((r) => r.date.startsWith(monthKey));

  // Count weekdays vs weekends
  let calendarWeekdayCount = 0;
  let weekendCount = 0;
  for (let d = 1; d <= daysCount; d++) {
    const dt = new Date(year, pm.monthIndex, d);
    const day = dt.getDay();
    if (day === 0 || day === 6) {
      weekendCount++;
    } else {
      calendarWeekdayCount++;
    }
  }

  // Workdays count: use actual recorded weekday working dates (accounting for company/national holidays) or calendar weekdays
  const recordedDates = Array.from(new Set(monthRecords.map((r) => r.date))).filter((d) => {
    const dt = new Date(`${d}T00:00:00`);
    const dow = dt.getDay();
    return dow !== 0 && dow !== 6;
  });
  const workdaysCount = recordedDates.length > 0 ? recordedDates.length : calendarWeekdayCount;

  // Pre-index records by `employeeId_YYYY-MM-DD`
  const recordMap = new Map<string, AttendanceRecord>();
  monthRecords.forEach((r) => {
    recordMap.set(`${r.employeeId}_${r.date}`, r);
  });

  const matrixRows: EmployeeMatrixRow[] = employees.map((emp) => {
    let totalH = 0;
    let totalI = 0;
    let totalC = 0;
    let totalS = 0;
    let totalA = 0;
    let totalX = 0;
    let totalWorkHours = 0;

    const days: DayMatrixCell[] = [];

    for (let d = 1; d <= daysCount; d++) {
      const dateStr = `${year}-${String(monthNum).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dt = new Date(year, pm.monthIndex, d);
      const dayOfWeek = dt.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const dayName = INDONESIAN_DAYS[dayOfWeek];

      const record = recordMap.get(`${emp.id}_${dateStr}`);

      let statusCode: DayMatrixCell['statusCode'] = isWeekend ? 'X' : '-';
      let label = isWeekend ? 'Libur Akhir Pekan' : 'Tidak Ada Data';
      let checkInTime = record?.checkInTime || null;
      let checkOutTime = record?.checkOutTime || null;
      let workHours = record?.workHours || 0;
      let notes = record?.notes;

      if (record) {
        if (record.status === 'tepat_waktu') {
          statusCode = 'H';
          label =
            record.workType === 'Visit Customer'
              ? 'Hadir Visit Customer'
              : 'Hadir WFO';
          totalH++;
        } else if (record.status === 'izin') {
          statusCode = 'I';
          label = 'Izin Resmi';
          totalI++;
        } else if (record.status === 'cuti') {
          statusCode = 'C';
          label = 'Cuti Tahunan';
          totalC++;
        } else if (record.status === 'sakit') {
          statusCode = 'S';
          label = 'Sakit';
          totalS++;
        } else if (record.status === 'alpha') {
          statusCode = 'A';
          label = 'Alpa (Tanpa Keterangan)';
          totalA++;
        }
        totalWorkHours += workHours;
      } else {
        if (isWeekend) {
          totalX++;
        }
      }

      days.push({
        day: d,
        dateStr,
        dayName,
        isWeekend,
        statusCode,
        label,
        checkInTime,
        checkOutTime,
        workHours,
        notes,
        recordId: record?.id,
        editCount: record?.editCount || 0,
      });
    }

    const totalMasuk = totalH;
    const effectiveScheduleDays = workdaysCount > 0 ? workdaysCount : 22;
    const attendancePercent =
      effectiveScheduleDays > 0
        ? Math.min(100, Math.round((totalMasuk / effectiveScheduleDays) * 1000) / 10)
        : 0;

    return {
      employee: emp,
      days,
      totalH,
      totalMasuk,
      totalI,
      totalC,
      totalS,
      totalA,
      totalX,
      totalWorkHours: Math.round(totalWorkHours * 10) / 10,
      attendancePercent,
    };
  });

  // Division Aggregates
  const totalH = matrixRows.reduce((sum, r) => sum + r.totalH, 0);
  const totalMasuk = totalH;
  const totalI = matrixRows.reduce((sum, r) => sum + r.totalI, 0);
  const totalC = matrixRows.reduce((sum, r) => sum + r.totalC, 0);
  const totalS = matrixRows.reduce((sum, r) => sum + r.totalS, 0);
  const totalA = matrixRows.reduce((sum, r) => sum + r.totalA, 0);
  const totalX = matrixRows.reduce((sum, r) => sum + r.totalX, 0);
  const totalWorkHours = matrixRows.reduce((sum, r) => sum + r.totalWorkHours, 0);

  const totalExpectedManDays = employees.length * workdaysCount;
  const avgAttendancePercent =
    totalExpectedManDays > 0
      ? Math.min(100, Math.round((totalMasuk / totalExpectedManDays) * 1000) / 10)
      : 0;

  return {
    monthKey,
    monthLabel: pm.label,
    year,
    monthIndex: pm.monthIndex,
    daysCount,
    workdaysCount,
    weekendCount,
    employeeCount: employees.length,
    matrixRows,
    totalH,
    totalMasuk,
    totalI,
    totalC,
    totalS,
    totalA,
    totalX,
    totalWorkHours: Math.round(totalWorkHours * 10) / 10,
    avgAttendancePercent,
  };
}
