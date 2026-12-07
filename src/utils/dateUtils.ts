export const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;

export const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

/**
 * 12-Month Period from April 2026 to March 2027
 */
export const PERIOD_MONTHS = [
  { key: '2026-04', label: 'April 2026', shortLabel: 'Apr 26', year: 2026, monthIndex: 3 },
  { key: '2026-05', label: 'Mei 2026', shortLabel: 'Mei 26', year: 2026, monthIndex: 4 },
  { key: '2026-06', label: 'Juni 2026', shortLabel: 'Jun 26', year: 2026, monthIndex: 5 },
  { key: '2026-07', label: 'Juli 2026', shortLabel: 'Jul 26', year: 2026, monthIndex: 6 },
  { key: '2026-08', label: 'Agustus 2026', shortLabel: 'Agu 26', year: 2026, monthIndex: 7 },
  { key: '2026-09', label: 'September 2026', shortLabel: 'Sep 26', year: 2026, monthIndex: 8 },
  { key: '2026-10', label: 'Oktober 2026', shortLabel: 'Okt 26', year: 2026, monthIndex: 9 },
  { key: '2026-11', label: 'November 2026', shortLabel: 'Nov 26', year: 2026, monthIndex: 10 },
  { key: '2026-12', label: 'Desember 2026', shortLabel: 'Des 26', year: 2026, monthIndex: 11 },
  { key: '2027-01', label: 'Januari 2027', shortLabel: 'Jan 27', year: 2027, monthIndex: 0 },
  { key: '2027-02', label: 'Februari 2027', shortLabel: 'Feb 27', year: 2027, monthIndex: 1 },
  { key: '2027-03', label: 'Maret 2027', shortLabel: 'Mar 27', year: 2027, monthIndex: 2 },
] as const;

/**
 * Returns "Bulan Tahun" (e.g. "April 2026", "Maret 2027") from date string or Date
 */
export function getIndonesianMonthYear(dateString: string | Date): string {
  if (!dateString) return '-';
  // If format is YYYY-MM-DD
  if (typeof dateString === 'string' && /^\d{4}-\d{2}/.test(dateString)) {
    const parts = dateString.split('-');
    const year = parts[0];
    const monthNum = parseInt(parts[1], 10);
    const monthName = INDONESIAN_MONTHS[monthNum - 1] || '';
    return `${monthName} ${year}`;
  }
  const d = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(d.getTime())) return '-';
  const monthName = INDONESIAN_MONTHS[d.getMonth()];
  const year = d.getFullYear();
  return `${monthName} ${year}`;
}

/**
 * Returns Indonesian Day Name from Date object
 */
export function getIndonesianDayName(date: Date): 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu' | 'Minggu' {
  return INDONESIAN_DAYS[date.getDay()] as 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu' | 'Minggu';
}

/**
 * Check if the day is standard workday (Senin - Jumat)
 * 1 = Senin, 2 = Selasa, 3 = Rabu, 4 = Kamis, 5 = Jumat
 */
export function isWorkDay(date: Date, workDays: number[] = [1, 2, 3, 4, 5]): boolean {
  const day = date.getDay();
  return workDays.includes(day);
}

/**
 * Format date to standard Indonesian readable format
 * e.g. "Kamis, 29 Oktober 2026"
 */
export function formatIndonesianDate(dateString: string | Date): string {
  const d = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(d.getTime())) return '-';
  const dayName = INDONESIAN_DAYS[d.getDay()];
  const dateNum = d.getDate();
  const monthName = INDONESIAN_MONTHS[d.getMonth()];
  const year = d.getFullYear();
  return `${dayName}, ${dateNum} ${monthName} ${year}`;
}

/**
 * Format to ISO date string (YYYY-MM-DD)
 */
export function toISODateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Format time to HH:mm:ss
 */
export function formatTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

/**
 * Parse time string HH:mm to minutes from start of day
 */
export function timeStringToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Calculate working hours between check-in and check-out
 */
export function calculateWorkHours(checkInTimeStr: string, checkOutTimeStr: string): number {
  const inMin = timeStringToMinutes(checkInTimeStr);
  const outMin = timeStringToMinutes(checkOutTimeStr);
  if (outMin <= inMin) return 0;
  const totalMinutes = outMin - inMin;
  // Subtract 60 mins for lunch break if worked > 5 hours
  const netMinutes = totalMinutes > 300 ? Math.max(0, totalMinutes - 60) : totalMinutes;
  return Number((netMinutes / 60).toFixed(1));
}

/**
 * Calculate work days between two dates excluding weekends (Saturday & Sunday)
 */
export function calculateWorkingDaysCount(startDateStr: string, endDateStr: string): number {
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);
  if (start > end) return 0;

  let count = 0;
  const current = new Date(start);
  while (current <= end) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) { // Not Sunday (0) and not Saturday (6)
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  return count;
}

/**
 * Haversine formula to calculate distance in meters between two lat/lng points
 */
export function calculateDistanceInMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth's radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  
  return Math.round(R * c);
}
