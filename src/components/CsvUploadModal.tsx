import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  Lock,
  ShieldCheck,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Info,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { AttendanceRecord, Employee } from '../types';
import {
  LOCKED_PERIOD_LABEL,
  LOCKED_RECORD_COUNT,
  CsvImportPreviewResult,
  parseAndMergeAttendanceCsv,
} from '../utils/attendanceLockUtils';
import { getIndonesianMonthYear } from '../utils/dateUtils';

interface CsvUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  existingRecords: AttendanceRecord[];
  onApplyImport: (mergedRecords: AttendanceRecord[]) => void;
  onSelectMonth?: (monthKey: string) => void;
}

export const CsvUploadModal: React.FC<CsvUploadModalProps> = ({
  isOpen,
  onClose,
  employees,
  existingRecords,
  onApplyImport,
  onSelectMonth,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [rawCsvText, setRawCsvText] = useState<string>('');
  const [replaceMatchingMonths, setReplaceMatchingMonths] = useState<boolean>(true);
  const [preview, setPreview] = useState<CsvImportPreviewResult | null>(null);
  const [importSuccess, setImportSuccess] = useState<{
    importedCount: number;
    importedMonths: string[];
    skippedLockedCount: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const processCsvText = (text: string, fileName: string, replaceFlag: boolean) => {
    setErrorMsg(null);
    setImportSuccess(null);
    if (!text.trim()) {
      setErrorMsg('File CSV kosong atau tidak dapat dibaca.');
      setPreview(null);
      return;
    }

    const result = parseAndMergeAttendanceCsv(
      text,
      existingRecords,
      employees,
      replaceFlag
    );

    if (
      result.importedRecordCount === 0 &&
      result.skippedLockedRecordCount === 0
    ) {
      setErrorMsg(
        'Tidak ditemukan baris absensi yang valid. Pastikan format kolom CSV sesuai (Tanggal scan;Tanggal;Jam;Nama).'
      );
    }

    setSelectedFileName(fileName);
    setRawCsvText(text);
    setPreview(result);
  };

  const handleFileSelected = async (file: File | undefined | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      processCsvText(text, file.name, replaceMatchingMonths);
    } catch {
      setErrorMsg('Gagal membaca file CSV. Pastikan file berformat teks CSV (.csv).');
    }
  };

  const handleToggleReplaceMode = (checked: boolean) => {
    setReplaceMatchingMonths(checked);
    if (rawCsvText && selectedFileName) {
      processCsvText(rawCsvText, selectedFileName, checked);
    }
  };

  const handleConfirmImport = () => {
    if (!preview || preview.importedRecordCount === 0) return;
    onApplyImport(preview.mergedRecords);
    setImportSuccess({
      importedCount: preview.importedRecordCount,
      importedMonths: preview.importedMonths,
      skippedLockedCount: preview.skippedLockedRecordCount,
    });
  };

  const handleReset = () => {
    setSelectedFileName('');
    setRawCsvText('');
    setPreview(null);
    setImportSuccess(null);
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#141923] border border-zinc-300 dark:border-zinc-700 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#d4d9df] dark:bg-[#19212d] px-5 py-4 flex items-center justify-between border-b border-zinc-300 dark:border-zinc-700">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">
                Upload & Impor Data Absensi CSV
              </h3>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 font-mono mt-0.5">
                Format Biometrik: Tanggal scan;Tanggal;Jam;Nama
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

        {/* Body */}
        <div className="p-5 space-y-4 text-xs max-h-[76vh] overflow-y-auto">
          {/* Locked Period Guarantee Banner */}
          <div className="p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-3">
            <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/70 text-amber-700 dark:text-amber-300 shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-amber-950 dark:text-amber-200 text-xs">
                  Periode {LOCKED_PERIOD_LABEL} Tersimpan & Terkunci
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900 text-amber-900 dark:text-amber-200 font-mono text-[10px] font-bold">
                  {LOCKED_RECORD_COUNT} Rekaman Final
                </span>
              </div>
              <p className="text-[11px] text-amber-900/90 dark:text-amber-300/90 leading-relaxed">
                Data absensi bulan <strong>April, Mei, Juni, Juli, Agustus, September, Oktober, dan November 2026</strong> sudah dikunci permanen. Jika file CSV baru memuat tanggal pada periode tersebut, baris tersebut otomatis dilewati dan data lama tidak akan berubah.
              </p>
            </div>
          </div>

          {/* Success State */}
          {importSuccess ? (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-3 animate-in fade-in duration-150">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
                    Data Absensi Baru Berhasil Disimpan!
                  </h4>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    Berhasil mengimpor <strong>{importSuccess.importedCount}</strong> catatan presensi harian ke bulan{' '}
                    <strong>
                      {importSuccess.importedMonths.map((m) => getIndonesianMonthYear(m)).join(', ')}
                    </strong>.
                    {importSuccess.skippedLockedCount > 0 && (
                      <>
                        {' '}Sebanyak <strong>{importSuccess.skippedLockedCount}</strong> entri pada periode terkunci ({LOCKED_PERIOD_LABEL}) dilewati dan tetap terlindungi.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onSelectMonth && importSuccess.importedMonths[0] && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectMonth(importSuccess.importedMonths[0]);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                  >
                    <span>Lihat {getIndonesianMonthYear(importSuccess.importedMonths[0])}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-zinc-800 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 rounded-lg text-xs font-semibold hover:bg-emerald-100/60 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Upload CSV Lain</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFileSelected(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/60 hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-zinc-900'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt,text/csv"
                  className="hidden"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                />
                <FileSpreadsheet className="w-9 h-9 text-blue-600 dark:text-blue-400 mx-auto mb-2" />
                <p className="font-bold text-sm text-zinc-900 dark:text-white">
                  {selectedFileName
                    ? `File dipilih: ${selectedFileName}`
                    : 'Klik untuk pilih file CSV atau tarik & lepas di sini'}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                  Mendukung file ekspor mesin absensi (.csv) dengan pemisah titik koma (;) atau koma (,)
                </p>
              </div>

              {/* Merge Mode Option */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceMatchingMonths}
                  onChange={(e) => handleToggleReplaceMode(e.target.checked)}
                  className="mt-0.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200 block">
                    Perbarui penuh bulan terbuka yang ada di CSV (November 2026 ke atas)
                  </span>
                  <span className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    Jika dicentang, data contoh pada bulan baru (misalnya November 2026) digantikan penuh oleh isi CSV. Data {LOCKED_PERIOD_LABEL} tetap terkunci dan tidak tersentuh.
                  </span>
                </div>
              </label>

              {/* Error Alert */}
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Preview Box */}
              {preview && (
                <div className="space-y-3 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
                    <span className="font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-blue-600" />
                      Ringkasan Pratinjau Impor
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      {preview.totalParsedLines} baris dibaca
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                      <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase block">
                        Siap Diimpor (Periode Terbuka)
                      </span>
                      <p className="text-lg font-black font-mono text-emerald-900 dark:text-emerald-200 mt-0.5">
                        {preview.importedRecordCount} Hari Hadir
                      </p>
                      <span className="text-[10.5px] text-emerald-700 dark:text-emerald-300 block mt-0.5">
                        {preview.importedMonths.length > 0
                          ? `Bulan: ${preview.importedMonths.map((m) => getIndonesianMonthYear(m)).join(', ')}`
                          : 'Tidak ada data bulan terbuka (≥ Nov 2026)'}
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
                      <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 uppercase flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        Dilewati / Dilindungi (Terkunci)
                      </span>
                      <p className="text-lg font-black font-mono text-amber-900 dark:text-amber-200 mt-0.5">
                        {preview.skippedLockedRecordCount} Hari Terkunci
                      </p>
                      <span className="text-[10.5px] text-amber-800 dark:text-amber-300 block mt-0.5">
                        {preview.skippedLockedMonths.length > 0
                          ? `Periode: ${preview.skippedLockedMonths.join(', ')}`
                          : `Tidak ada baris ${LOCKED_PERIOD_LABEL} di CSV ini`}
                      </span>
                    </div>
                  </div>

                  {preview.unknownNames.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[11px] text-zinc-600 dark:text-zinc-300 flex items-start gap-2">
                      <Info className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">Nama tidak terdaftar ({preview.unknownNames.length}): </span>
                        <span className="font-mono">{preview.unknownNames.join(', ')}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-zinc-50 dark:bg-[#111620] border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            {importSuccess ? 'Tutup' : 'Batal'}
          </button>

          {!importSuccess && (
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={!preview || preview.importedRecordCount === 0}
              className={`px-4 py-2 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors ${
                !preview || preview.importedRecordCount === 0
                  ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-xs'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Simpan & Impor Data Baru</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
