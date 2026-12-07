import React, { useState } from 'react';
import { 
  TrendingUp, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  BarChart3, 
  Activity,
  ArrowUpRight,
  Sparkles,
  Info
} from 'lucide-react';
import { AttendanceRecord, Employee } from '../types';
import { PERIOD_MONTHS, INDONESIAN_DAYS } from '../utils/dateUtils';

interface AttendanceTrendChartProps {
  records: AttendanceRecord[];
  employees: Employee[];
  selectedMonth: string;
  onSelectMonth: (monthKey: string) => void;
}

export const AttendanceTrendChart: React.FC<AttendanceTrendChartProps> = ({
  records,
  employees,
  selectedMonth,
  onSelectMonth,
}) => {
  const [chartMode, setChartMode] = useState<'monthly_12' | 'daily_month'>('monthly_12');
  const [hoveredMonthIndex, setHoveredMonthIndex] = useState<number | null>(null);
  const [hoveredDayNum, setHoveredDayNum] = useState<number | null>(null);
  const [pinnedDayNum, setPinnedDayNum] = useState<number | null>(null);

  const totalEmployees = employees.length || 1;

  // 1. Calculate Monthly Trend across 12-Month Period (April 2026 - Maret 2027)
  const monthlyTrendData = PERIOD_MONTHS.map((pm, idx) => {
    const mRecords = records.filter((r) => r.date.startsWith(pm.key));
    
    // Unique weekday workdays with attendance records
    const recordedDates = Array.from(new Set(mRecords.map((r) => r.date))).filter((d) => {
      const dt = new Date(`${d}T00:00:00`);
      const dow = dt.getDay();
      return dow !== 0 && dow !== 6;
    });
    
    // Total weekdays in month (Monday-Friday) as fallback
    const totalDaysInMonth = new Date(pm.year, pm.monthIndex + 1, 0).getDate();
    let weekdayCount = 0;
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const day = new Date(pm.year, pm.monthIndex, d).getDay();
      if (day !== 0 && day !== 6) weekdayCount++;
    }
    
    const workdaysCount = recordedDates.length > 0 ? recordedDates.length : weekdayCount;
    const totalExpectedAttendances = totalEmployees * workdaysCount;

    const presentRecords = mRecords.filter(
      (r) => r.status === 'tepat_waktu'
    );
    const leaveCount = mRecords.filter(
      (r) => r.status === 'cuti' || r.status === 'sakit' || r.status === 'izin'
    ).length;

    const presentCount = presentRecords.length;
    const attendanceRate = totalExpectedAttendances > 0 
      ? Math.min(100, Number(((presentCount / totalExpectedAttendances) * 100).toFixed(1)))
      : 0;

    const totalWorkHours = mRecords.reduce((acc, curr) => acc + (curr.workHours || 0), 0);

    return {
      index: idx,
      key: pm.key,
      label: pm.label,
      shortLabel: pm.shortLabel,
      year: pm.year,
      monthIndex: pm.monthIndex,
      workdaysCount,
      presentCount,
      totalExpectedAttendances,
      attendanceRate,
      leaveCount,
      totalWorkHours: Number(totalWorkHours.toFixed(1)),
      isSelected: pm.key === selectedMonth,
      hasData: mRecords.length > 0,
    };
  });

  // Calculate overall annual statistics
  const monthsWithData = monthlyTrendData.filter((m) => m.hasData);
  const avgAnnualAttendanceRate = monthsWithData.length > 0
    ? Number((monthsWithData.reduce((acc, m) => acc + m.attendanceRate, 0) / monthsWithData.length).toFixed(1))
    : 0;

  const bestMonth = [...monthsWithData].sort((a, b) => b.attendanceRate - a.attendanceRate)[0] || monthlyTrendData[0];
  const activeMonthData = monthlyTrendData.find((m) => m.key === selectedMonth) || monthlyTrendData[0];

  // 2. Calculate Daily Trend for Selected Month
  const [selYearStr, selMonthStr] = selectedMonth.split('-');
  const selYear = parseInt(selYearStr, 10) || 2026;
  const selMonth = parseInt(selMonthStr, 10) || 4; // 1-indexed
  const daysInSelMonth = new Date(selYear, selMonth, 0).getDate();

  const dailyTrendData = Array.from({ length: daysInSelMonth }, (_, i) => {
    const dayNum = i + 1;
    const dateStr = `${selYear}-${String(selMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    const dt = new Date(selYear, selMonth - 1, dayNum);
    const dayOfWeek = dt.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const dayName = INDONESIAN_DAYS[dayOfWeek];

    const dayRecords = records.filter((r) => r.date === dateStr);
    const presentRecords = dayRecords.filter(
      (r) => r.status === 'tepat_waktu'
    );
    const leaveCount = dayRecords.filter(
      (r) => r.status === 'cuti' || r.status === 'sakit' || r.status === 'izin'
    ).length;

    const presentCount = presentRecords.length;
    const attendanceRate = totalEmployees > 0 && !isWeekend
      ? Math.min(100, Math.round((presentCount / totalEmployees) * 100))
      : isWeekend && presentCount > 0
      ? 100
      : 0;

    return {
      dayNum,
      dateStr,
      dayName,
      isWeekend,
      presentCount,
      leaveCount,
      attendanceRate,
      hasRecords: dayRecords.length > 0,
    };
  });

  const activeDailyWorkdays = dailyTrendData.filter((d) => !d.isWeekend && d.hasRecords);
  const avgDailyAttendance = activeDailyWorkdays.length > 0
    ? Math.round(activeDailyWorkdays.reduce((acc, d) => acc + d.attendanceRate, 0) / activeDailyWorkdays.length)
    : 0;

  // Active inspected day for the live hover detail card
  const defaultWorkday = activeDailyWorkdays[0] || dailyTrendData.find((d) => !d.isWeekend) || dailyTrendData[0];
  const inspectedDayNum = hoveredDayNum ?? pinnedDayNum ?? defaultWorkday?.dayNum ?? 1;
  const activeInspectedDay = dailyTrendData.find((d) => d.dayNum === inspectedDayNum) || defaultWorkday || dailyTrendData[0];

  return (
    <div className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Top Header & Chart Mode Switcher */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
              Analisis & Trend Kehadiran Karyawan (WFO)
            </h4>
            <span className="text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>Rata-rata: {activeMonthData.attendanceRate}%</span>
            </span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Visualisasi persentase kehadiran bulanan staf PT Titus Tekform Indonesia sepanjang periode April 2026 – Maret 2027.
          </p>
        </div>

        {/* View Mode Toggle: 12 Bulan vs Harian Bulan Terpilih */}
        <div className="inline-flex rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setChartMode('monthly_12')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              chartMode === 'monthly_12'
                ? 'bg-white dark:bg-zinc-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Trend 12 Bulan</span>
          </button>

          <button
            type="button"
            onClick={() => setChartMode('daily_month')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              chartMode === 'daily_month'
                ? 'bg-white dark:bg-zinc-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Trend Harian ({activeMonthData.shortLabel})</span>
          </button>
        </div>
      </div>

      {/* Mini KPI Highlights Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">Rata-rata Kehadiran ({activeMonthData.shortLabel})</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold font-mono text-blue-900 dark:text-blue-300">
              {activeMonthData.attendanceRate}%
            </span>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
              {activeMonthData.presentCount} / {activeMonthData.totalExpectedAttendances}
            </span>
          </div>
          <span className="text-[10px] text-zinc-400 dark:text-zinc-500 block mt-0.5">Bulan aktif</span>
        </div>

        <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">Rata-rata 12 Bulan</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold font-mono text-zinc-900 dark:text-zinc-100">
              {avgAnnualAttendanceRate}%
            </span>
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400">tahunan</span>
          </div>
          <span className="text-[10px] text-zinc-400 dark:text-zinc-500 block mt-0.5">Apr 2026 – Mar 2027</span>
        </div>

        <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">Hadir WFO ({activeMonthData.shortLabel})</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
              {activeMonthData.presentCount}
            </span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Hari</span>
          </div>
          <span className="text-[10px] text-zinc-400 dark:text-zinc-500 block mt-0.5">100% Presensi Kantor</span>
        </div>

        <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">Total Jam Kerja</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold font-mono text-zinc-900 dark:text-zinc-100">
              {activeMonthData.totalWorkHours}
            </span>
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">Jam</span>
          </div>
          <span className="text-[10px] text-zinc-400 dark:text-zinc-500 block mt-0.5">Akumulasi presensi</span>
        </div>
      </div>

      {/* TAMPILAN 1: TREND 12 BULAN (BAR CHART) */}
      {chartMode === 'monthly_12' && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <div className="flex items-center gap-1.5 font-medium text-slate-700">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>Persentase Kehadiran per Bulan (Klik kolom untuk memilih bulan):</span>
            </div>
            <span className="text-[11px] text-blue-600 font-medium hidden sm:inline">
              Kolom terpilih: <strong>{activeMonthData.label}</strong>
            </span>
          </div>

          {/* Chart Container */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/40">
            {/* Bars Grid */}
            <div className="grid grid-cols-12 gap-1.5 sm:gap-2.5 items-end h-48 sm:h-52 pt-8 pb-2 px-1 border-b border-slate-200 relative">
              {/* Baseline 100% and 50% gridlines */}
              <div className="absolute inset-x-0 top-8 border-b border-dashed border-slate-200 pointer-events-none flex justify-end pr-2">
                <span className="text-[9px] text-slate-400 font-mono -mt-2">100% Target</span>
              </div>
              <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-slate-200 pointer-events-none flex justify-end pr-2">
                <span className="text-[9px] text-slate-400 font-mono -mt-2">50%</span>
              </div>

              {monthlyTrendData.map((m) => {
                const heightPercent = Math.max(12, m.attendanceRate);
                const isSelected = m.isSelected;
                const isHovered = hoveredMonthIndex === m.index;

                return (
                  <div
                    key={m.key}
                    onClick={() => onSelectMonth(m.key)}
                    onMouseEnter={() => setHoveredMonthIndex(m.index)}
                    onMouseLeave={() => setHoveredMonthIndex(null)}
                    className="flex flex-col items-center justify-end h-full group cursor-pointer relative"
                  >
                    {/* Hover Floating Tooltip */}
                    {isHovered && (
                      <div className={`absolute bottom-full mb-2 z-40 w-44 bg-slate-900 text-white rounded-lg p-2.5 shadow-xl text-left pointer-events-none animate-in fade-in duration-100 ${
                        m.index === 0 ? 'left-0' : m.index >= 10 ? 'right-0' : 'left-1/2 -translate-x-1/2'
                      }`}>
                        <div className="text-[11px] font-bold text-blue-300 border-b border-slate-700 pb-1">
                          {m.label}
                        </div>
                        <div className="mt-1.5 space-y-1 text-[10px]">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Rata-rata Hadir:</span>
                            <span className="font-bold text-emerald-400">{m.attendanceRate}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Total Presensi:</span>
                            <span className="font-mono">{m.presentCount} / {m.totalExpectedAttendances}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Total Jam Kerja:</span>
                            <span className="font-mono text-emerald-300">{m.totalWorkHours} Jam</span>
                          </div>
                        </div>
                        <div className="mt-1 pt-1 border-t border-slate-800 text-[9px] text-slate-400 italic text-center">
                          Klik untuk buka rekap bulan ini
                        </div>
                      </div>
                    )}

                    {/* Percentage text above bar */}
                    <span
                      className={`text-[9px] sm:text-[10px] font-mono font-bold mb-1 transition-transform ${
                        isSelected
                          ? 'text-blue-700 scale-105'
                          : isHovered
                          ? 'text-slate-900'
                          : 'text-slate-600'
                      }`}
                    >
                      {m.attendanceRate > 0 ? `${m.attendanceRate}%` : '-'}
                    </span>

                    {/* Bar Pill */}
                    <div className="w-full max-w-[36px] bg-slate-200 rounded-t-md h-full flex flex-col justify-end overflow-hidden">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-md transition-all duration-300 flex flex-col justify-between p-0.5 ${
                          isSelected
                            ? 'bg-blue-600 ring-2 ring-blue-500 shadow-md'
                            : m.attendanceRate >= 95
                            ? 'bg-emerald-500 group-hover:bg-emerald-600'
                            : m.attendanceRate >= 80
                            ? 'bg-blue-500 group-hover:bg-blue-600'
                            : 'bg-amber-500 group-hover:bg-amber-600'
                        }`}
                      />
                    </div>

                    {/* Month label below bar */}
                    <div className="mt-2 text-center">
                      <span
                        className={`text-[10px] sm:text-[11px] block transition-colors leading-tight ${
                          isSelected
                            ? 'font-bold text-blue-700 underline decoration-2'
                            : 'font-medium text-slate-600 group-hover:text-slate-900'
                        }`}
                      >
                        {m.shortLabel.split(' ')[0]}
                      </span>
                      <span className="text-[9px] text-slate-400 font-mono hidden sm:block">
                        '{m.shortLabel.split(' ')[1]}
                      </span>
                    </div>

                    {/* Active Selected Badge */}
                    {isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1"></span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Bottom Legend */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pt-3">
              <div className="flex items-center gap-4 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-500"></span>
                  <span>Sangat Baik (≥ 95%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-blue-500"></span>
                  <span>Baik (80% – 94%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-amber-500"></span>
                  <span>Perlu Perhatian (&lt; 80%)</span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500">
                <span>Klik kolom bulan untuk memperbarui tabel rekapitulasi di bawah</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAMPILAN 2: TREND HARIAN BULAN AKTIF (DAILY ATTENDANCE TIMELINE) */}
      {chartMode === 'daily_month' && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <div className="flex items-center gap-1.5 font-medium text-slate-700">
              <Activity className="w-3.5 h-3.5 text-blue-600" />
              <span>Trend Kehadiran Harian Bulan {activeMonthData.label} (Hari 1 s/d {daysInSelMonth}):</span>
            </div>
            <span className="text-[11px] text-blue-700 font-medium">
              Rata-rata Hari Kerja: <strong>{avgDailyAttendance}% Kehadiran</strong>
            </span>
          </div>

          {/* Interactive Live Inspection Card: Visible on hover & click/tap */}
          <div className={`p-3.5 rounded-xl border transition-all duration-150 ${
            activeInspectedDay.isWeekend
              ? 'bg-zinc-100/80 dark:bg-zinc-900/80 border-zinc-300 dark:border-zinc-800'
              : activeInspectedDay.attendanceRate >= 95
              ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800'
              : 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs ${
                  activeInspectedDay.isWeekend
                    ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                    : 'bg-blue-600 text-white'
                }`}>
                  {String(activeInspectedDay.dayNum).padStart(2, '0')}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h5 className="text-xs font-bold text-zinc-900 dark:text-white">
                      {activeInspectedDay.dayName}, {activeInspectedDay.dateStr}
                    </h5>
                    {activeInspectedDay.isWeekend ? (
                      <span className="text-[10px] font-semibold bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 px-1.5 py-0.5 rounded">
                        Libur Akhir Pekan
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                        Hari Kerja WFO
                      </span>
                    )}
                    {hoveredDayNum && (
                      <span className="text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 animate-pulse">
                        Menyorot Tanggal Ini
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {activeInspectedDay.isWeekend
                      ? 'Jadwal libur resmi PT Titus Tekform Indonesia'
                      : 'Rincian kehadiran biometrik harian seluruh staf di kantor'}
                  </p>
                </div>
              </div>

              {/* Detailed stats chips */}
              <div className="flex items-center gap-2 text-xs flex-wrap">
                {!activeInspectedDay.isWeekend ? (
                  <>
                    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 shadow-2xs">
                      <span className="text-zinc-500 dark:text-zinc-400 text-[10px] block">Tingkat Hadir</span>
                      <div className="flex items-baseline gap-1 font-mono">
                        <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">{activeInspectedDay.attendanceRate}%</span>
                        <span className="text-[10px] text-zinc-400">({activeInspectedDay.presentCount}/{totalEmployees})</span>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 shadow-2xs">
                      <span className="text-zinc-500 dark:text-zinc-400 text-[10px] block">Masuk WFO</span>
                      <span className="text-sm font-bold font-mono text-emerald-700 dark:text-emerald-400">{activeInspectedDay.presentCount} Staf</span>
                    </div>

                    {activeInspectedDay.leaveCount > 0 && (
                      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 shadow-2xs">
                        <span className="text-zinc-500 dark:text-zinc-400 text-[10px] block">Cuti / Izin</span>
                        <span className="text-sm font-bold font-mono text-purple-700 dark:text-purple-400">{activeInspectedDay.leaveCount} Staf</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                    {activeInspectedDay.presentCount > 0 
                      ? `Tercatat ${activeInspectedDay.presentCount} orang hadir WFO di akhir pekan` 
                      : 'Tidak ada jam kerja operasional'}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 bg-zinc-50/50 dark:bg-zinc-900/40">
            {/* Daily Grid with unclipped overflow and headroom */}
            <div className="flex items-end gap-1 sm:gap-1.5 h-48 sm:h-52 pt-16 pb-2 border-b border-zinc-200 dark:border-zinc-800 overflow-x-auto relative sm:overflow-visible">
              {dailyTrendData.map((d) => {
                const isHovered = hoveredDayNum === d.dayNum;
                const isInspected = activeInspectedDay.dayNum === d.dayNum;
                const isOff = d.isWeekend;
                const heightPercent = isOff 
                  ? (d.presentCount > 0 ? 30 : 10) 
                  : Math.max(14, d.attendanceRate);

                return (
                  <div
                    key={d.dayNum}
                    onMouseEnter={() => setHoveredDayNum(d.dayNum)}
                    onMouseLeave={() => setHoveredDayNum(null)}
                    onClick={() => {
                      setPinnedDayNum(pinnedDayNum === d.dayNum ? null : d.dayNum);
                      setHoveredDayNum(d.dayNum);
                    }}
                    className={`flex-1 min-w-[22px] sm:min-w-[28px] flex flex-col items-center justify-end h-full group relative cursor-pointer rounded-t-md transition-colors ${
                      isInspected
                        ? 'bg-blue-100/60 ring-1 ring-blue-400 z-20'
                        : 'hover:bg-slate-100/70'
                    }`}
                  >
                    {/* Hover Floating Tooltip with boundary clamping */}
                    {isHovered && (
                      <div className={`absolute bottom-full mb-1.5 z-50 w-44 sm:w-48 bg-slate-900 text-white rounded-lg p-2.5 shadow-2xl text-left pointer-events-none animate-in fade-in zoom-in-95 duration-100 ${
                        d.dayNum <= 4 
                          ? 'left-0' 
                          : d.dayNum >= daysInSelMonth - 4 
                          ? 'right-0' 
                          : 'left-1/2 -translate-x-1/2'
                      }`}>
                        <div className="text-[11px] font-bold text-blue-300 border-b border-slate-700 pb-1 flex items-center justify-between">
                          <span>{d.dayName}, {d.dateStr}</span>
                          <span className="text-[9px] px-1 rounded bg-slate-800 text-slate-300">Tgl {d.dayNum}</span>
                        </div>
                        <div className="mt-1.5 space-y-1 text-[10px]">
                          {isOff ? (
                            <div className="text-amber-300 font-medium">
                              Hari Akhir Pekan
                              {d.presentCount > 0 && ` · ${d.presentCount} Hadir WFO`}
                            </div>
                          ) : (
                            <>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Kehadiran:</span>
                                <span className="font-bold text-emerald-400">{d.attendanceRate}%</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Total Hadir:</span>
                                <span className="font-mono text-white">{d.presentCount} / {totalEmployees} Staf</span>
                              </div>
                              {d.leaveCount > 0 && (
                                <div className="flex justify-between">
                                  <span className="text-slate-400">Cuti / Izin:</span>
                                  <span className="text-purple-300">{d.leaveCount} Staf</span>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Percentage or Label */}
                    <span className={`text-[8px] sm:text-[9px] font-mono mb-1 transition-all ${
                      isInspected 
                        ? 'font-bold text-blue-700 scale-110' 
                        : 'text-slate-500'
                    }`}>
                      {isOff ? (d.presentCount > 0 ? `${d.presentCount}` : 'X') : `${d.attendanceRate}%`}
                    </span>

                    {/* Bar */}
                    <div className="w-full bg-slate-200/80 rounded-t-xs h-full flex flex-col justify-end overflow-hidden">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-xs transition-all duration-150 ${
                          isInspected
                            ? 'ring-2 ring-blue-500 shadow-md'
                            : ''
                        } ${
                          isOff
                            ? 'bg-slate-300 group-hover:bg-slate-400'
                            : d.attendanceRate >= 95
                            ? 'bg-emerald-500 group-hover:bg-emerald-600'
                            : d.attendanceRate >= 80
                            ? 'bg-blue-500 group-hover:bg-blue-600'
                            : 'bg-amber-500 group-hover:bg-amber-600'
                        }`}
                      />
                    </div>

                    {/* Day number */}
                    <div className="mt-1 flex flex-col items-center">
                      <span
                        className={`text-[9px] sm:text-[10px] font-mono leading-tight ${
                          isInspected
                            ? 'text-blue-700 font-bold'
                            : isOff
                            ? 'text-slate-400'
                            : 'text-slate-700 font-semibold'
                        }`}
                      >
                        {String(d.dayNum).padStart(2, '0')}
                      </span>
                      {isInspected && (
                        <span className="w-1 h-1 rounded-full bg-blue-600 mt-0.5"></span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Daily Legend */}
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-3">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-emerald-500"></span>
                  Kehadiran Penuh (≥ 95%)
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-amber-500"></span>
                  Kehadiran Berkurang / Izin
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-slate-300"></span>
                  Libur Akhir Pekan (X)
                </span>
              </div>
              <span className="text-[10px] text-blue-600 font-medium">
                Arahkan kursor atau klik pada batang tanggal untuk melihat rincian presensi hari tersebut
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
