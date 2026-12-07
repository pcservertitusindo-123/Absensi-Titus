import React, { useState } from 'react';
import { 
  Clock, 
  Calendar, 
  ShieldCheck,
  RotateCcw, 
  Save, 
  Check, 
  Building 
} from 'lucide-react';
import { CompanySettings } from '../types';

interface WorkScheduleSettingsProps {
  settings: CompanySettings;
  onSaveSettings: (settings: CompanySettings) => void;
  onResetData: () => void;
}

export const WorkScheduleSettings: React.FC<WorkScheduleSettingsProps> = ({
  settings,
  onSaveSettings,
  onResetData,
}) => {
  const [formData, setFormData] = useState<CompanySettings>(settings);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const daysList = [
    { id: 1, name: 'Senin', defaultActive: true },
    { id: 2, name: 'Selasa', defaultActive: true },
    { id: 3, name: 'Rabu', defaultActive: true },
    { id: 4, name: 'Kamis', defaultActive: true },
    { id: 5, name: 'Jumat', defaultActive: true },
    { id: 6, name: 'Sabtu (Akhir Pekan)', defaultActive: false },
    { id: 0, name: 'Minggu (Akhir Pekan)', defaultActive: false },
  ];

  const handleToggleDay = (dayId: number) => {
    let updatedWorkDays = [...formData.workDays];
    if (updatedWorkDays.includes(dayId)) {
      updatedWorkDays = updatedWorkDays.filter((d) => d !== dayId);
    } else {
      updatedWorkDays.push(dayId);
    }
    setFormData({
      ...formData,
      workDays: updatedWorkDays,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(formData);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-600" />
            Pengaturan Jadwal Kerja (Senin - Jumat) & Aturan Presensi
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Konfigurasi jam masuk, jam pulang, dan radius lokasi kantor
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetData}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            title="Kembalikan data ke awal demo"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            <span>Reset Data Demo</span>
          </button>

          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
          >
            {savedSuccess ? <Check className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
            <span>{savedSuccess ? 'Tersimpan!' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Hari Kerja Aktif */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            1. Hari Kerja Aktif Karyawan
          </h4>
          <p className="text-xs text-slate-500">
            Sesuai kebijakan perusahaan, operasional kantor berlangsung 5 hari kerja (Senin sampai Jumat).
          </p>

          <div className="space-y-2 pt-1">
            {daysList.map((day) => {
              const isActive = formData.workDays.includes(day.id);
              const isWeekend = day.id === 0 || day.id === 6;
              return (
                <label
                  key={day.id}
                  className={`flex items-center justify-between p-3 rounded-lg border text-xs cursor-pointer transition-colors ${
                    isActive
                      ? 'border-blue-500 bg-blue-50/50 text-blue-900 font-semibold'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={() => handleToggleDay(day.id)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>{day.name}</span>
                  </div>
                  <span className={`text-[11px] font-normal ${isWeekend ? 'text-amber-600' : 'text-slate-500'}`}>
                    {isActive ? (isWeekend ? 'Hadir WFO Akhir Pekan' : 'Hari Kerja Wajib') : 'Libur Operasional'}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Card 2: Jam Kerja */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            2. Waktu Masuk & Jam Pulang
          </h4>

          <div className="space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Jam Mulai Absen Pagi
                </label>
                <input
                  type="time"
                  value={formData.schedule.checkInStart}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      schedule: { ...formData.schedule, checkInStart: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Jam Masuk Target
                </label>
                <input
                  type="time"
                  value={formData.schedule.checkInTarget}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      schedule: { ...formData.schedule, checkInTarget: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Jam Pulang Reguler (Senin - Jumat)
              </label>
              <input
                type="time"
                value={formData.schedule.checkOutTarget}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    schedule: { ...formData.schedule, checkOutTarget: e.target.value },
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
                required
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Jam Istirahat Reguler
              </label>
              <input
                type="text"
                value={formData.schedule.breakTime}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    schedule: { ...formData.schedule, breakTime: e.target.value },
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Khusus Hari Jumat (Istirahat & Sholat Jumat)
              </label>
              <input
                type="text"
                value={formData.schedule.fridayBreakTime}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    schedule: { ...formData.schedule, fridayBreakTime: e.target.value },
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Card 3: Lokasi & Radius Geofencing */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4 lg:col-span-2">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Building className="w-4 h-4 text-blue-600" />
            3. Informasi Perusahaan & Radius Lokasi Kantor
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="lg:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Nama Perusahaan
              </label>
              <input
                type="text"
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                required
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Alamat Kantor Pusat
              </label>
              <input
                type="text"
                value={formData.officeAddress}
                onChange={(e) => setFormData({ ...formData, officeAddress: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                required
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Latitude Kantor
              </label>
              <input
                type="number"
                step="0.00001"
                value={formData.officeCoordinates.lat}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    officeCoordinates: { ...formData.officeCoordinates, lat: parseFloat(e.target.value) || 0 },
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
                required
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Longitude Kantor
              </label>
              <input
                type="number"
                step="0.00001"
                value={formData.officeCoordinates.lng}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    officeCoordinates: { ...formData.officeCoordinates, lng: parseFloat(e.target.value) || 0 },
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
                required
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Radius Geofencing (Meter)
              </label>
              <input
                type="number"
                value={formData.geofenceRadiusMeters}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    geofenceRadiusMeters: parseInt(e.target.value, 10) || 100,
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
                required
              />
            </div>

            <div className="flex items-center gap-2.5 pt-4 text-xs text-blue-900 bg-blue-50/70 border border-blue-200 p-3 rounded-lg">
              <Building className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Kebijakan Presensi: <strong>100% WFO (Work From Office)</strong> di lokasi kantor PT Titus Tekform Indonesia. Fitur WFH telah ditiadakan.</span>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
