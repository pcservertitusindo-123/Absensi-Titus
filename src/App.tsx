import React, { useState, useEffect, useMemo } from 'react';
import { Sidebar, MainTabType } from './components/Sidebar';
import { TopNavbar } from './components/TopNavbar';
import { DashboardView } from './components/DashboardView';
import { MonthlyRecapTable } from './components/MonthlyRecapTable';
import { DailyMatrixTable } from './components/DailyMatrixTable';
import { YearlyTrendView } from './components/YearlyTrendView';
import { EmployeeDirectory } from './components/EmployeeDirectory';
import { AttendanceKiosk } from './components/AttendanceKiosk';
import { LeaveManagement } from './components/LeaveManagement';
import { DayCellDetailModal } from './components/DayCellDetailModal';
import { EmployeeMonthlyDetailModal } from './components/EmployeeMonthlyDetailModal';
import { MonthlyAttendanceDetailModal } from './components/MonthlyAttendanceDetailModal';
import { PrintReportModal } from './components/PrintReportModal';
import { CsvUploadModal } from './components/CsvUploadModal';
import { GoogleSignInScreen } from './components/GoogleSignInScreen';

import {
  Employee,
  AttendanceRecord,
  LeaveRequest,
  CompanySettings
} from './types';
import { GoogleUser } from './types/auth';
import {
  DEFAULT_COMPANY_SETTINGS,
  INITIAL_EMPLOYEES,
  getInitialAttendanceData,
  INITIAL_LEAVE_REQUESTS
} from './data/mockData';
import {
  toISODateString,
  getIndonesianDayName,
  PERIOD_MONTHS
} from './utils/dateUtils';
import {
  calculateMonthlyMatrix,
  DayMatrixCell
} from './utils/matrixUtils';
import {
  enforceLockedAttendanceRecords,
  isLockedMonth,
  persistLockedArchiveSnapshot
} from './utils/attendanceLockUtils';
import {
  resolveEffectiveAccessMode,
} from './utils/authUtils';

export default function App() {
  // Navigation tab state (default: 'dashboard')
  const [activeTab, setActiveTab] = useState<MainTabType>('dashboard');

  // Selected Month (April 2026 – Maret 2027)
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-04');

  // Sidebar Layout States
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Modal States
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isCsvUploadModalOpen, setIsCsvUploadModalOpen] = useState(false);
  const [isMonthLogModalOpen, setIsMonthLogModalOpen] = useState(false);
  const [selectedCellData, setSelectedCellData] = useState<{
    cell: DayMatrixCell;
    employee: Employee;
  } | null>(null);
  const [selectedEmployeeForDetail, setSelectedEmployeeForDetail] = useState<Employee | null>(null);

  // Simulation date state for kiosk
  const [simulatedDate, setSimulatedDate] = useState<Date | null>(null);

  // Status Verifikator Presensi State
  const [isVerifierActive, setIsVerifierActive] = useState<boolean>(true);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  const PUBLIC_GUEST_USER: GoogleUser = {
    id: 'public-viewer',
    email: 'publik@titusindo.com',
    name: 'Akses Publik',
    picture: '',
    domain: 'titusindo.com',
    signedInAt: new Date().toISOString(),
    accessMode: 'guest',
    hasVerificationAccess: false,
    role: 'Akses Publik (Read-Only & Unduh)',
  };

  // Authentication state held strictly in React memory (never persisted in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<GoogleUser>(PUBLIC_GUEST_USER);

  useEffect(() => {
    try {
      sessionStorage.removeItem('presensi_google_user');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const isFullAccess = resolveEffectiveAccessMode(googleUser, authToken) === 'full';
  const isGuestMode = !isFullAccess;

  const CSV_IMPORT_VERSION = 'csv_20261206_v14_november_locked';

  const PRIOR_VERSIONS = [
    'csv_20261206_v13_november_full',
    'csv_20261206_v12_november_2026',
    'csv_20261123_v11_oktober_asri_peri',
    'csv_20261123_v10_oktober_locked',
    'csv_20261122_v9_oktober',
    'csv_20261118_v8_sih_mulyadi_fix',
    'csv_20261118_v7_locked_apr_sep',
    'csv_20261118_v6_agustus_september',
    'csv_20261118_v5_leave_sync_apr_jul',
    'csv_20261118_v4_asri_mei15',
    'csv_20261118_v3_rustam_apr29_mei29',
    'csv_20261118_v2_updates_locked_apr_jul',
    'csv_20261118_juni_juli',
    'csv_20261118_locked_apr_jul',
  ];

  // 1. Employees state (16 Karyawan dari berkas CSV)
  const [employees, setEmployees] = useState<Employee[]>(() => {
    try {
      const version = localStorage.getItem('presensi_csv_version');
      if (version === CSV_IMPORT_VERSION) {
        const saved = localStorage.getItem('presensi_employees');
        if (saved) {
          const parsed: Employee[] = JSON.parse(saved);
          if (parsed.length >= 16) return parsed;
        }
      }
      return INITIAL_EMPLOYEES;
    } catch {
      return INITIAL_EMPLOYEES;
    }
  });

  // 2. Attendance records state (April–November 2026 terkunci permanen + bulan berikutnya terbuka)
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>(() => {
    try {
      const version = localStorage.getItem('presensi_csv_version');
      if (version === CSV_IMPORT_VERSION) {
        const saved = localStorage.getItem('presensi_records');
        if (saved) {
          return enforceLockedAttendanceRecords(JSON.parse(saved));
        }
      } else if (version && PRIOR_VERSIONS.includes(version)) {
        const saved = localStorage.getItem('presensi_records');
        if (saved) {
          const parsed: AttendanceRecord[] = JSON.parse(saved);
          return enforceLockedAttendanceRecords(parsed);
        }
      }
      return enforceLockedAttendanceRecords(getInitialAttendanceData());
    } catch {
      return enforceLockedAttendanceRecords(getInitialAttendanceData());
    }
  });

  // 3. Leave requests state
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(() => {
    try {
      const version = localStorage.getItem('presensi_csv_version');
      if (version === CSV_IMPORT_VERSION) {
        const saved = localStorage.getItem('presensi_leaves');
        if (saved) {
          return JSON.parse(saved);
        }
      }
      return INITIAL_LEAVE_REQUESTS;
    } catch {
      return INITIAL_LEAVE_REQUESTS;
    }
  });

  // 4. Company settings
  const [companySettings, setCompanySettings] = useState<CompanySettings>(() => {
    try {
      const saved = localStorage.getItem('presensi_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...parsed,
          companyName: 'PT Titus Tekform Indonesia',
          officeAddress: 'Taman Tekno Blok L2 No. 6-7',
          officeCoordinates: DEFAULT_COMPANY_SETTINGS.officeCoordinates,
          schedule: {
            ...parsed.schedule,
            checkInTarget: '08:30',
            fridayBreakTime: parsed.schedule?.fridayBreakTime || '11:45 - 13:00 (Sholat Jumat)',
          },
        };
      }
      return DEFAULT_COMPANY_SETTINGS;
    } catch {
      return DEFAULT_COMPANY_SETTINGS;
    }
  });

  // Ensure CSV data & locked April–November 2026 archive are initialized
  useEffect(() => {
    try {
      const version = localStorage.getItem('presensi_csv_version');
      persistLockedArchiveSnapshot();
      if (version !== CSV_IMPORT_VERSION) {
        const existingSaved = localStorage.getItem('presensi_records');
        const canPreserveOtherUnlocked =
          Boolean(version && PRIOR_VERSIONS.includes(version)) && Boolean(existingSaved);

        let nextRecords: AttendanceRecord[];
        if (canPreserveOtherUnlocked) {
          const parsedSaved: AttendanceRecord[] = JSON.parse(existingSaved!);
          nextRecords = enforceLockedAttendanceRecords(parsedSaved);
        } else {
          nextRecords = enforceLockedAttendanceRecords(getInitialAttendanceData());
        }

        localStorage.setItem('presensi_employees', JSON.stringify(INITIAL_EMPLOYEES));
        localStorage.setItem('presensi_records', JSON.stringify(nextRecords));
        localStorage.setItem('presensi_leaves', JSON.stringify(INITIAL_LEAVE_REQUESTS));
        localStorage.setItem('presensi_csv_version', CSV_IMPORT_VERSION);

        setEmployees(INITIAL_EMPLOYEES);
        setAttendanceRecords(nextRecords);
        setLeaveRequests(INITIAL_LEAVE_REQUESTS);
      }
    } catch (e) {
      console.error('Error migrating data:', e);
    }
  }, []);

  // Persist states to localStorage (with April–July 2026 archive protection)
  useEffect(() => {
    localStorage.setItem('presensi_employees', JSON.stringify(employees));
  }, [employees]);

  useEffect(() => {
    const safeguarded = enforceLockedAttendanceRecords(attendanceRecords);
    localStorage.setItem('presensi_records', JSON.stringify(safeguarded));
    persistLockedArchiveSnapshot();
  }, [attendanceRecords]);

  useEffect(() => {
    localStorage.setItem('presensi_leaves', JSON.stringify(leaveRequests));
  }, [leaveRequests]);

  // Compute monthly matrix and summary
  const monthlySummary = useMemo(() => {
    return calculateMonthlyMatrix(selectedMonth, employees, attendanceRecords);
  }, [selectedMonth, employees, attendanceRecords]);

  // Handle Sign In (token stored only in JS/React memory)
  const handleGoogleSignIn = (user: GoogleUser, token?: string) => {
    const validToken = token || null;
    const effectiveMode = resolveEffectiveAccessMode(user, validToken);
    const normalizedUser: GoogleUser = {
      ...user,
      accessMode: effectiveMode,
      hasVerificationAccess: effectiveMode === 'full',
      role:
        effectiveMode === 'full'
          ? 'Verifikator Presensi · Full Akses'
          : 'Akses Publik (Read-Only & Unduh)',
    };
    setAuthToken(effectiveMode === 'full' ? validToken : null);
    setGoogleUser(normalizedUser);
    setIsVerifierActive(effectiveMode === 'full');
    setIsLoginModalOpen(false);
  };

  // Handle Sign Out (returns to Public Read-Only mode)
  const handleSignOut = () => {
    setAuthToken(null);
    setGoogleUser(PUBLIC_GUEST_USER);
    setIsVerifierActive(false);
    setIsCsvUploadModalOpen(false);
    setSelectedCellData(null);
  };

  // Record Attendance Handler (Insert or Update - blocked in Guest Mode or locked months)
  const handleRecordAttendance = (record: AttendanceRecord) => {
    if (!isFullAccess || isLockedMonth(record.date)) return;
    setAttendanceRecords((prev) => {
      const index = prev.findIndex((r) => r.id === record.id);
      if (index >= 0) {
        const next = [...prev];
        next[index] = { ...record, locked: false };
        return enforceLockedAttendanceRecords(next);
      }
      return enforceLockedAttendanceRecords([{ ...record, locked: false }, ...prev]);
    });
  };

  // Apply CSV Import (Blocked in Guest Mode & protected against overwriting locked months)
  const handleApplyCsvImport = (mergedRecords: AttendanceRecord[]) => {
    if (!isFullAccess) return;
    setAttendanceRecords(enforceLockedAttendanceRecords(mergedRecords));
  };

  // Delete Record (Blocked in Guest Mode or locked months)
  const handleDeleteRecord = (id: string) => {
    if (!isFullAccess) return;
    const target = attendanceRecords.find((r) => r.id === id);
    if (!target || isLockedMonth(target.date) || target.locked) return;
    setAttendanceRecords((prev) =>
      enforceLockedAttendanceRecords(prev.filter((r) => r.id !== id))
    );
  };

  // Leave Handlers (Blocked in Guest Mode or locked months)
  const handleSubmitLeave = (newRequest: LeaveRequest) => {
    if (!isFullAccess || isLockedMonth(newRequest.startDate) || isLockedMonth(newRequest.endDate)) return;
    setLeaveRequests((prev) => [newRequest, ...prev]);
  };

  const handleUpdateLeaveStatus = (id: string, status: 'disetujui' | 'ditolak') => {
    if (!isFullAccess) return;
    const targetReq = leaveRequests.find((r) => r.id === id);
    if (targetReq && (isLockedMonth(targetReq.startDate) || isLockedMonth(targetReq.endDate))) {
      return;
    }

    setLeaveRequests((prev) =>
      prev.map((req) => {
        if (req.id === id) {
          return {
            ...req,
            status,
            reviewedBy: 'Manajemen Operasional Titus Indo',
            reviewedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
          };
        }
        return req;
      })
    );

    // Sync approved open-period leave into attendanceRecords (unlocked dates only)
    if (status === 'disetujui' && targetReq) {
      const emp = employees.find((e) => e.id === targetReq.employeeId);
      if (emp) {
        const start = new Date(`${targetReq.startDate}T00:00:00`);
        const end = new Date(`${targetReq.endDate}T00:00:00`);
        const syncedDayRecords: AttendanceRecord[] = [];

        const cur = new Date(start);
        while (cur <= end) {
          const day = cur.getDay();
          const dateStr = toISODateString(cur);
          if (day !== 0 && day !== 6 && !isLockedMonth(dateStr)) {
            syncedDayRecords.push({
              id: `rec-${dateStr}-${emp.id}`,
              employeeId: emp.id,
              employeeNip: emp.nip || '',
              employeeName: emp.name,
              department: emp.department,
              office: emp.office || 'Tekno',
              date: dateStr,
              dayName: getIndonesianDayName(cur),
              checkInTime: null,
              checkOutTime: null,
              status: targetReq.type,
              workHours: 0,
              workType: 'WFO',
              location: {
                lat: -6.3475,
                lng: 106.671,
                address: 'Kantor PT Titus Tekform Indonesia, Taman Tekno Blok L2 No. 6-7',
                distanceToOffice: 0,
                withinRadius: true,
              },
              notes: targetReq.reason,
              locked: false,
            });
          }
          cur.setDate(cur.getDate() + 1);
        }

        if (syncedDayRecords.length > 0) {
          setAttendanceRecords((prev) => {
            const byKey = new Map(syncedDayRecords.map((r) => [`${r.date}_${r.employeeId}`, r]));
            const remaining = prev.filter((r) => !byKey.has(`${r.date}_${r.employeeId}`));
            return enforceLockedAttendanceRecords([...remaining, ...syncedDayRecords]);
          });
        }
      }
    }
  };

  // Employee CRUD (Blocked in Guest Mode)
  const handleAddEmployee = (emp: Employee) => {
    if (!isFullAccess) return;
    setEmployees((prev) => [...prev, emp]);
  };

  const handleUpdateEmployee = (updatedEmp: Employee) => {
    if (!isFullAccess) return;
    setEmployees((prev) => prev.map((e) => (e.id === updatedEmp.id ? updatedEmp : e)));
    setAttendanceRecords((prev) =>
      enforceLockedAttendanceRecords(
        prev.map((r) =>
          !isLockedMonth(r.date) && r.employeeId === updatedEmp.id
            ? { ...r, employeeName: updatedEmp.name, department: updatedEmp.department }
            : r
        )
      )
    );
  };

  const handleDeleteEmployee = (id: string) => {
    if (!isFullAccess) return;
    setEmployees((prev) => prev.filter((e) => e.id !== id));
    setAttendanceRecords((prev) =>
      enforceLockedAttendanceRecords(
        prev.filter((r) => isLockedMonth(r.date) || r.employeeId !== id)
      )
    );
    setLeaveRequests((prev) => prev.filter((l) => l.employeeId !== id));
  };

  // Export CSV Handler
  const handleDownloadCsv = () => {
    if (activeTab === 'matrix') {
      // Export Matriks Harian
      const headers = [
        'No',
        'Nama Karyawan',
        'Departemen',
        'Kantor',
        ...Array.from({ length: monthlySummary.daysCount }, (_, i) => `Tgl ${i + 1}`),
        'Hadir (H)',
        'Total Masuk',
        'Izin (I)',
        'Cuti (C)',
        'Sakit (S)',
        'Alpa (A)',
        'Libur (X)',
        'Total Jam Kerja',
        '% Kehadiran',
      ];

      const rows = monthlySummary.matrixRows.map((r, idx) => [
        idx + 1,
        `"${r.employee.name}"`,
        `"${r.employee.department}"`,
        `"${r.employee.office || 'Tekno'}"`,
        ...r.days.map((d) => d.statusCode),
        r.totalH,
        r.totalMasuk,
        r.totalI,
        r.totalC,
        r.totalS,
        r.totalA,
        r.totalX,
        r.totalWorkHours,
        `"${r.attendancePercent}%"`,
      ]);

      const csvContent =
        'data:text/csv;charset=utf-8,\uFEFF' +
        [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `Matriks_Absensi_${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      // Export Rekapitulasi Bulanan
      const headers = [
        'No',
        'NIK',
        'Nama Karyawan',
        'Departemen',
        'Kantor',
        'Hari Kerja',
        'Hadir (H)',
        'Total Masuk (H)',
        'Izin (I)',
        'Cuti (C)',
        'Sakit (S)',
        'Alpa (A)',
        'Libur (X)',
        'Total Jam Kerja',
        '% Kehadiran',
      ];

      const rows = monthlySummary.matrixRows.map((r, idx) => [
        idx + 1,
        `"${r.employee.nip || ''}"`,
        `"${r.employee.name}"`,
        `"${r.employee.department}"`,
        `"${r.employee.office || 'Tekno'}"`,
        monthlySummary.workdaysCount,
        r.totalH,
        r.totalMasuk,
        r.totalI,
        r.totalC,
        r.totalS,
        r.totalA,
        r.totalX,
        r.totalWorkHours,
        `"${r.attendancePercent}%"`,
      ]);

      const csvContent =
        'data:text/csv;charset=utf-8,\uFEFF' +
        [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `Rekap_Presensi_${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // If Verifier Login screen is requested, render 2-Mode Login Screen with option to return to Public View
  if (isLoginModalOpen) {
    return (
      <GoogleSignInScreen
        initialMode="full"
        onSignIn={handleGoogleSignIn}
        onCancel={() => setIsLoginModalOpen(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-[#0c1017] text-zinc-900 dark:text-zinc-100 flex font-sans transition-colors duration-200">
      {/* 1. Left Industrial Collapsible Sidebar */}
      <Sidebar
        currentTab={activeTab}
        setCurrentTab={setActiveTab}
        selectedMonthId={selectedMonth}
        onSelectMonth={setSelectedMonth}
        monthlySummary={monthlySummary}
        onDownloadCsv={handleDownloadCsv}
        onOpenPrint={() => setIsPrintModalOpen(true)}
        onOpenUploadCsv={isFullAccess ? () => setIsCsvUploadModalOpen(true) : undefined}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        employeeCount={employees.length}
        isGuestMode={isGuestMode}
      />

      {/* 2. Main Content Right Panel */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen overflow-x-hidden">
        {/* Top Navbar Header */}
        <TopNavbar
          currentTab={activeTab}
          selectedMonthId={selectedMonth}
          onSelectMonth={setSelectedMonth}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onOpenPrint={() => setIsPrintModalOpen(true)}
          onDownloadCsv={handleDownloadCsv}
          onOpenUploadCsv={isFullAccess ? () => setIsCsvUploadModalOpen(true) : undefined}
          googleUser={googleUser}
          onLogout={handleSignOut}
          isVerifierActive={isFullAccess && isVerifierActive}
          onToggleVerifier={
            isFullAccess ? () => setIsVerifierActive((prev) => !prev) : undefined
          }
          isGuestMode={isGuestMode}
          authToken={authToken}
          onOpenLogin={isGuestMode ? () => setIsLoginModalOpen(true) : undefined}
        />

        {/* Dynamic Tab Body Viewport */}
        <main className="flex-1 w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 no-print min-w-0">
          {/* TAB 1: Dashboard Utama */}
          {activeTab === 'dashboard' && (
            <DashboardView
              summary={monthlySummary}
              records={attendanceRecords}
              employees={employees}
              selectedMonth={selectedMonth}
              onSelectMonth={setSelectedMonth}
              onSelectEmployee={(emp) => setSelectedEmployeeForDetail(emp)}
              onSwitchTab={setActiveTab}
            />
          )}

          {/* TAB 2: Rekapitulasi Bulanan */}
          {activeTab === 'recap' && (
            <MonthlyRecapTable
              summary={monthlySummary}
              onSelectEmployee={(emp) => setSelectedEmployeeForDetail(emp)}
              onDownloadCsv={handleDownloadCsv}
              onOpenPrint={() => setIsPrintModalOpen(true)}
            />
          )}

          {/* TAB 3: Matriks Harian (1-31) */}
          {activeTab === 'matrix' && (
            <DailyMatrixTable
              summary={monthlySummary}
              onSelectCell={(cell, emp) => setSelectedCellData({ cell, employee: emp })}
              onSelectEmployee={(emp) => setSelectedEmployeeForDetail(emp)}
              onDownloadCsv={handleDownloadCsv}
              onOpenPrint={() => setIsPrintModalOpen(true)}
            />
          )}

          {/* TAB 4: Tren Tahunan (12 Bulan) */}
          {activeTab === 'yearly' && (
            <YearlyTrendView
              records={attendanceRecords}
              employees={employees}
              selectedMonth={selectedMonth}
              onSelectMonth={(m) => {
                setSelectedMonth(m);
                setActiveTab('matrix');
              }}
              onSelectEmployee={(emp) => setSelectedEmployeeForDetail(emp)}
              onDownloadCsv={handleDownloadCsv}
            />
          )}

          {/* TAB 5: Data Karyawan (16 Staf) */}
          {activeTab === 'employees' && (
            <EmployeeDirectory
              employees={employees}
              attendanceRecords={attendanceRecords}
              onAddEmployee={handleAddEmployee}
              onUpdateEmployee={handleUpdateEmployee}
              onDeleteEmployee={isFullAccess ? handleDeleteEmployee : undefined}
              onSelectEmployee={(emp) => setSelectedEmployeeForDetail(emp)}
              readOnly={isGuestMode}
            />
          )}

          {/* TAB 6: Presensi Kiosk / Mesin Fingerprint */}
          {activeTab === 'kiosk' && (
            <AttendanceKiosk
              employees={employees}
              attendanceRecords={attendanceRecords}
              onRecordAttendance={handleRecordAttendance}
              companySettings={companySettings}
              simulatedDate={simulatedDate}
              setSimulatedDate={setSimulatedDate}
              loggedInGoogleEmail={googleUser.email}
              readOnly={isGuestMode}
            />
          )}

          {/* TAB 7: Pengajuan Cuti & Izin */}
          {activeTab === 'leave' && (
            <LeaveManagement
              leaveRequests={leaveRequests}
              attendanceRecords={attendanceRecords}
              employees={employees}
              selectedMonth={selectedMonth}
              onSubmitLeave={handleSubmitLeave}
              onUpdateLeaveStatus={handleUpdateLeaveStatus}
              readOnly={isGuestMode}
            />
          )}
        </main>

        {/* Industrial Sticky Footer */}
        <footer className="bg-[#dce1e6] dark:bg-[#131720] border-t border-[#cfd6dc] dark:border-zinc-800 py-3.5 mt-auto no-print transition-colors">
          <div className="w-full px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-700 dark:text-zinc-400">
            <div className="font-semibold flex items-center gap-2">
              <span className="w-2 h-2 bg-zinc-600 dark:bg-zinc-400 rounded-xs"></span>
              <span>
                © 2026 - 2027 PT. Titus Tekform Indonesia · Precision Attendance & Operations Management
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
              <span className="bg-zinc-300/80 dark:bg-zinc-800 px-2 py-0.5 rounded border border-zinc-400/40 dark:border-zinc-700">
                Siklus: Apr 2026 – Mar 2027
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* MODAL 1: Day Cell Detail Modal (Opened when matrix cell is clicked) */}
      {selectedCellData && selectedCellData.cell && selectedCellData.employee && (
        <DayCellDetailModal
          cell={selectedCellData.cell}
          employee={selectedCellData.employee}
          currentUser={googleUser}
          canVerifyPresensi={isFullAccess && isVerifierActive}
          existingRecord={
            attendanceRecords.find(
              (r) =>
                r.employeeId === selectedCellData.employee.id &&
                r.date === selectedCellData.cell.dateStr
            ) || null
          }
          onSaveAttendance={(updatedRec) => {
            if (!isFullAccess || isLockedMonth(updatedRec.date)) return;
            handleRecordAttendance(updatedRec);
            const sc = updatedRec.status === 'tepat_waktu' ? 'H' :
                       updatedRec.status === 'izin' ? 'I' :
                       updatedRec.status === 'cuti' ? 'C' :
                       updatedRec.status === 'sakit' ? 'S' :
                       updatedRec.status === 'alpha' ? 'A' : 'H';
            const lb = updatedRec.status === 'tepat_waktu'
                         ? (updatedRec.workType === 'Visit Customer' ? 'Hadir Visit Customer' : 'Hadir WFO') :
                       updatedRec.status === 'izin' ? 'Izin Resmi' :
                       updatedRec.status === 'cuti' ? 'Cuti Tahunan' :
                       updatedRec.status === 'sakit' ? 'Sakit' : 'Hadir';

            setSelectedCellData({
              ...selectedCellData,
              cell: {
                ...selectedCellData.cell,
                statusCode: sc,
                label: lb,
                checkInTime: updatedRec.checkInTime,
                checkOutTime: updatedRec.checkOutTime,
                workHours: updatedRec.workHours,
                notes: updatedRec.notes,
                editCount: updatedRec.editCount,
              }
            });
          }}
          onClose={() => setSelectedCellData(null)}
          onOpenEmployeeCalendar={(emp) => setSelectedEmployeeForDetail(emp)}
        />
      )}

      {/* MODAL 2: Employee Monthly Detail Modal (Calendar View) */}
      {selectedEmployeeForDetail && (
        <EmployeeMonthlyDetailModal
          employee={selectedEmployeeForDetail}
          isOpen={true}
          onClose={() => setSelectedEmployeeForDetail(null)}
          monthKey={selectedMonth}
          monthLabel={monthlySummary.monthLabel}
          records={attendanceRecords.filter((r) => r.date.startsWith(selectedMonth))}
          allEmployees={employees}
          onSelectEmployee={(emp) => setSelectedEmployeeForDetail(emp)}
        />
      )}

      {/* MODAL 3: Print Report Modal */}
      {isPrintModalOpen && (
        <PrintReportModal
          isOpen={true}
          onClose={() => setIsPrintModalOpen(false)}
          employees={employees}
          attendanceRecords={attendanceRecords}
          companySettings={companySettings}
        />
      )}

      {/* MODAL 4: Monthly Log Biometric Modal */}
      {isMonthLogModalOpen && (
        <MonthlyAttendanceDetailModal
          isOpen={true}
          onClose={() => setIsMonthLogModalOpen(false)}
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          records={attendanceRecords}
          employees={employees}
          onSelectEmployee={(emp) => setSelectedEmployeeForDetail(emp)}
          onOpenPrintReport={() => setIsPrintModalOpen(true)}
        />
      )}

      {/* MODAL 5: Upload CSV Modal (Full Akses Verifikator Only & Protects Locked April–September 2026) */}
      {isFullAccess && (
        <CsvUploadModal
          isOpen={isCsvUploadModalOpen}
          onClose={() => setIsCsvUploadModalOpen(false)}
          employees={employees}
          existingRecords={attendanceRecords}
          onApplyImport={handleApplyCsvImport}
          onSelectMonth={setSelectedMonth}
        />
      )}
    </div>
  );
}
