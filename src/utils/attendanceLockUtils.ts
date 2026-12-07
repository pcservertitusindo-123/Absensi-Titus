import { AttendanceRecord, Employee } from '../types';
import { APRIL_2026_ATTENDANCE_RECORDS } from '../data/april2026Attendance';
import { MEI_2026_ATTENDANCE_RECORDS } from '../data/mei2026Attendance';
import { JUNI_2026_ATTENDANCE_RECORDS } from '../data/juni2026Attendance';
import { JULI_2026_ATTENDANCE_RECORDS } from '../data/juli2026Attendance';
import { AGUSTUS_2026_ATTENDANCE_RECORDS } from '../data/agustus2026Attendance';
import { SEPTEMBER_2026_ATTENDANCE_RECORDS } from '../data/september2026Attendance';
import { OKTOBER_2026_ATTENDANCE_RECORDS } from '../data/oktober2026Attendance';
import { NOVEMBER_2026_ATTENDANCE_RECORDS } from '../data/november2026Attendance';
import {
  calculateWorkHours,
  getIndonesianDayName,
  getIndonesianMonthYear,
} from './dateUtils';

export const LOCKED_ATTENDANCE_MONTHS = [
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
] as const;

export const LOCKED_PERIOD_LABEL = 'April 2026 – November 2026';
export const LOCKED_STORAGE_KEY = 'presensi_locked_archive_apr_nov_2026';

export function isLockedMonth(dateOrMonthKey?: string | null): boolean {
  if (!dateOrMonthKey || typeof dateOrMonthKey !== 'string') return false;
  const trimmed = dateOrMonthKey.trim();
  return LOCKED_ATTENDANCE_MONTHS.some((monthKey) => trimmed.startsWith(monthKey));
}

function cloneAndFreezeRecord(rec: AttendanceRecord): AttendanceRecord {
  return Object.freeze({
    ...rec,
    locked: true,
    location: Object.freeze({ ...rec.location }),
  });
}

// Canonical immutable archive for April 2026 – November 2026
const CANONICAL_LOCKED_RECORDS: readonly AttendanceRecord[] = Object.freeze(
  [
    ...APRIL_2026_ATTENDANCE_RECORDS,
    ...MEI_2026_ATTENDANCE_RECORDS,
    ...JUNI_2026_ATTENDANCE_RECORDS,
    ...JULI_2026_ATTENDANCE_RECORDS,
    ...AGUSTUS_2026_ATTENDANCE_RECORDS,
    ...SEPTEMBER_2026_ATTENDANCE_RECORDS,
    ...OKTOBER_2026_ATTENDANCE_RECORDS,
    ...NOVEMBER_2026_ATTENDANCE_RECORDS,
  ].map(cloneAndFreezeRecord)
);

export const LOCKED_RECORD_COUNT = CANONICAL_LOCKED_RECORDS.length;

/**
 * Returns fresh copies of the locked canonical April–November 2026 attendance records
 * so React state and downstream UI remain immutable against mutations.
 */
export function getLockedArchiveRecords(): AttendanceRecord[] {
  return CANONICAL_LOCKED_RECORDS.map((rec) => ({
    ...rec,
    locked: true,
    location: { ...rec.location },
  }));
}

export const getLockedAprilToJulyRecords = getLockedArchiveRecords;

/**
 * Enforces immutability for April 2026 – November 2026:
 * Any records in 2026-04 .. 2026-11 from incoming state/storage/uploads are discarded
 * and replaced unconditionally with the verified locked canonical archive.
 */
export function enforceLockedAttendanceRecords(
  records: AttendanceRecord[]
): AttendanceRecord[] {
  const unlockedRecords = (records || [])
    .filter((rec) => rec && !isLockedMonth(rec.date))
    .map((rec) => ({
      ...rec,
      locked: false,
    }));

  return [...getLockedArchiveRecords(), ...unlockedRecords];
}

/**
 * Persists the locked canonical snapshot separately in localStorage as a verifiable backup.
 */
export function persistLockedArchiveSnapshot(): void {
  try {
    const payload = {
      period: LOCKED_PERIOD_LABEL,
      months: [...LOCKED_ATTENDANCE_MONTHS],
      count: CANONICAL_LOCKED_RECORDS.length,
      lockedAt: '2026-12-06T20:14:00.000Z',
      records: getLockedArchiveRecords(),
    };
    localStorage.setItem(LOCKED_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error('Gagal menyimpan arsip terkunci ke localStorage:', err);
  }
}

export interface CsvImportPreviewResult {
  mergedRecords: AttendanceRecord[];
  importedRecordCount: number;
  importedScanCount: number;
  importedMonths: string[];
  skippedLockedRecordCount: number;
  skippedLockedScanCount: number;
  skippedLockedMonths: string[];
  unknownNames: string[];
  invalidRowsCount: number;
  totalParsedLines: number;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseDateToISO(rawDate: string): string | null {
  const cleaned = rawDate.trim();
  if (!cleaned) return null;

  const isoMatch = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const monthNum = parseInt(m, 10);
    const dayNum = parseInt(d, 10);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return `${y}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    }
  }

  const dmyMatch = cleaned.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const monthNum = parseInt(m, 10);
    const dayNum = parseInt(d, 10);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return `${y}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    }
  }

  return null;
}

function normalizeTimeStr(rawTime: string): string | null {
  const cleaned = rawTime.trim();
  const match = cleaned.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const hh = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10);
  const ss = match[3] ? parseInt(match[3], 10) : 0;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function normalizeEmployeeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function getOfficeAddress(office?: string): { address: string; lat: number; lng: number } {
  if (office === 'Semarang') {
    return {
      address: 'Kantor Cabang Semarang, PT Titus Tekform Indonesia',
      lat: -6.9932,
      lng: 110.4203,
    };
  }
  if (office === 'Surabaya') {
    return {
      address: 'Kantor Cabang Surabaya, PT Titus Tekform Indonesia',
      lat: -7.2575,
      lng: 112.7521,
    };
  }
  return {
    address: 'Kantor PT Titus Tekform Indonesia, Taman Tekno Blok L2 No. 6-7',
    lat: -6.3475,
    lng: 106.671,
  };
}

/**
 * Parses a biometric scan CSV (e.g. `Tanggal scan;Tanggal;Jam;Nama`),
 * protects April–July 2026 by skipping any rows in LOCKED_ATTENDANCE_MONTHS,
 * and prepares merged records for unlocked months (August 2026 onwards).
 */
export function parseAndMergeAttendanceCsv(
  csvText: string,
  existingRecords: AttendanceRecord[],
  employees: Employee[],
  replaceMatchingUnlockedMonths: boolean = true
): CsvImportPreviewResult {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rawLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) {
    return {
      mergedRecords: enforceLockedAttendanceRecords(existingRecords),
      importedRecordCount: 0,
      importedScanCount: 0,
      importedMonths: [],
      skippedLockedRecordCount: 0,
      skippedLockedScanCount: 0,
      skippedLockedMonths: [],
      unknownNames: [],
      invalidRowsCount: 0,
      totalParsedLines: 0,
    };
  }

  const firstNonEmpty = rawLines[0];
  const semicolonCount = (firstNonEmpty.match(/;/g) || []).length;
  const commaCount = (firstNonEmpty.match(/,/g) || []).length;
  const delimiter = semicolonCount >= commaCount ? ';' : ',';

  const headerLineIdx = rawLines.findIndex((line) => {
    const cols = splitCsvLine(line, delimiter).map((c) => c.toLowerCase());
    return (
      cols.some((c) => c.includes('tanggal') || c.includes('date')) &&
      cols.some((c) => c.includes('nama') || c.includes('name'))
    );
  });
  const hasHeader = headerLineIdx >= 0;

  let tanggalColIdx = 1;
  let jamColIdx = 2;
  let namaColIdx = 3;
  let tanggalScanColIdx = 0;

  if (hasHeader) {
    const headerCols = splitCsvLine(rawLines[headerLineIdx], delimiter).map((c) =>
      c.toLowerCase()
    );
    const exactTanggalIdx = headerCols.findIndex((c) => c === 'tanggal' || c === 'date');
    const scanIdx = headerCols.findIndex((c) => c.includes('scan'));
    const jamIdx = headerCols.findIndex((c) => c.includes('jam') || c.includes('time'));
    const namaIdx = headerCols.findIndex((c) => c.includes('nama') || c.includes('name'));

    tanggalScanColIdx = scanIdx >= 0 ? scanIdx : 0;
    tanggalColIdx = exactTanggalIdx >= 0 ? exactTanggalIdx : scanIdx >= 0 ? scanIdx : 0;
    jamColIdx = jamIdx >= 0 ? jamIdx : exactTanggalIdx >= 0 ? exactTanggalIdx + 1 : 2;
    namaColIdx = namaIdx >= 0 ? namaIdx : headerCols.length - 1;
  }

  const dataLines = hasHeader ? rawLines.slice(headerLineIdx + 1) : rawLines;

  const empByName = new Map<string, Employee>();
  employees.forEach((emp) => {
    empByName.set(normalizeEmployeeName(emp.name), emp);
  });

  const unknownNamesSet = new Set<string>();
  let invalidRowsCount = 0;
  let skippedLockedScanCount = 0;
  const skippedLockedKeys = new Set<string>();
  const skippedLockedMonthsSet = new Set<string>();

  const unlockedScansByKey = new Map<
    string,
    { dateStr: string; employee: Employee; times: string[] }
  >();
  let importedScanCount = 0;

  for (const line of dataLines) {
    const cols = splitCsvLine(line, delimiter);
    if (cols.length < 3) {
      invalidRowsCount++;
      continue;
    }

    const effectiveTanggal =
      !hasHeader && cols.length === 3 ? cols[0] : cols[tanggalColIdx] || cols[tanggalScanColIdx] || '';
    const effectiveJam =
      !hasHeader && cols.length === 3 ? cols[1] : cols[jamColIdx] || cols[tanggalScanColIdx] || '';
    const effectiveNama =
      !hasHeader && cols.length === 3 ? cols[2] : cols[namaColIdx] || '';

    const dateStr = parseDateToISO(effectiveTanggal) || parseDateToISO(cols[tanggalScanColIdx] || '');
    const timeStr = normalizeTimeStr(effectiveJam) || normalizeTimeStr(cols[tanggalScanColIdx] || '');

    if (!dateStr || !timeStr || !effectiveNama.trim()) {
      invalidRowsCount++;
      continue;
    }

    const emp = empByName.get(normalizeEmployeeName(effectiveNama));
    if (!emp) {
      unknownNamesSet.add(effectiveNama.trim());
      continue;
    }

    const monthKey = dateStr.slice(0, 7);

    // STRICT LOCK CHECK: Skip any row in April 2026 – November 2026
    if (isLockedMonth(monthKey)) {
      skippedLockedScanCount++;
      skippedLockedKeys.add(`${dateStr}_${emp.id}`);
      skippedLockedMonthsSet.add(getIndonesianMonthYear(monthKey));
      continue;
    }

    importedScanCount++;
    const key = `${dateStr}_${emp.id}`;
    const existingGroup = unlockedScansByKey.get(key);
    if (existingGroup) {
      existingGroup.times.push(timeStr);
    } else {
      unlockedScansByKey.set(key, {
        dateStr,
        employee: emp,
        times: [timeStr],
      });
    }
  }

  const importedMonthsSet = new Set<string>();
  const newUnlockedRecords: AttendanceRecord[] = [];

  for (const group of unlockedScansByKey.values()) {
    const { dateStr, employee, times } = group;
    const sortedTimes = [...times].sort();
    const isSingleScan = sortedTimes.length === 1;
    const isAfternoonSingle = isSingleScan && sortedTimes[0] >= '12:00:00';

    const checkInTime = isAfternoonSingle ? null : sortedTimes[0];
    const checkOutTime = isAfternoonSingle
      ? sortedTimes[0]
      : sortedTimes.length > 1
        ? sortedTimes[sortedTimes.length - 1]
        : null;
    const workHours =
      checkInTime && checkOutTime ? calculateWorkHours(checkInTime, checkOutTime) : 0;

    const dt = new Date(`${dateStr}T00:00:00`);
    const dayOfWeek = dt.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const dayName = getIndonesianDayName(dt);
    const officeInfo = getOfficeAddress(employee.office);
    const monthKey = dateStr.slice(0, 7);

    importedMonthsSet.add(monthKey);

    let notes: string;
    if (isAfternoonSingle && checkOutTime) {
      notes = isWeekend
        ? `Hadir WFO Akhir Pekan · Hanya scan pulang (${checkOutTime.substring(0, 5)} WIB)`
        : `Hanya scan pulang (${checkOutTime.substring(0, 5)} WIB)`;
    } else if (isSingleScan && checkInTime) {
      notes = isWeekend
        ? `Hadir WFO Akhir Pekan (Masuk ${checkInTime.substring(0, 5)} WIB) · Belum/Tidak scan pulang`
        : `Hadir WFO (Masuk ${checkInTime.substring(0, 5)} WIB) · Belum/Tidak scan pulang`;
    } else {
      notes = isWeekend
        ? `Hadir WFO Akhir Pekan (Masuk ${checkInTime!.substring(0, 5)} WIB)`
        : `Hadir WFO (Masuk ${checkInTime!.substring(0, 5)} WIB)`;
    }

    newUnlockedRecords.push({
      id: `rec-${dateStr}-${employee.id}`,
      employeeId: employee.id,
      employeeNip: employee.nip || '',
      employeeName: employee.name,
      department: employee.department,
      office: employee.office || 'Tekno',
      date: dateStr,
      dayName,
      checkInTime,
      checkOutTime,
      status: 'tepat_waktu',
      workHours,
      workType: 'WFO',
      location: {
        lat: officeInfo.lat,
        lng: officeInfo.lng,
        address: officeInfo.address,
        distanceToOffice: 15,
        withinRadius: true,
      },
      notes,
      ...(isWeekend ? { isWeekend: true } : {}),
    });
  }

  const newIds = new Set(newUnlockedRecords.map((r) => r.id));
  const newEmployeeDates = new Set(
    newUnlockedRecords.map((r) => `${r.date}_${r.employeeId}`)
  );

  const retainedUnlocked = existingRecords.filter((rec) => {
    if (isLockedMonth(rec.date)) return false;
    const recMonth = rec.date.slice(0, 7);
    if (replaceMatchingUnlockedMonths && importedMonthsSet.has(recMonth)) {
      return false;
    }
    if (newIds.has(rec.id) || newEmployeeDates.has(`${rec.date}_${rec.employeeId}`)) {
      return false;
    }
    return true;
  });

  const mergedRecords = enforceLockedAttendanceRecords([
    ...retainedUnlocked,
    ...newUnlockedRecords,
  ]);

  return {
    mergedRecords,
    importedRecordCount: newUnlockedRecords.length,
    importedScanCount,
    importedMonths: Array.from(importedMonthsSet).sort(),
    skippedLockedRecordCount: skippedLockedKeys.size,
    skippedLockedScanCount,
    skippedLockedMonths: Array.from(skippedLockedMonthsSet),
    unknownNames: Array.from(unknownNamesSet),
    invalidRowsCount,
    totalParsedLines: dataLines.length,
  };
}
