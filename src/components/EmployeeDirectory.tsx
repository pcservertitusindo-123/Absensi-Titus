import React, { useState } from 'react';
import { Users, Plus, Search, X, Edit2, Trash2, Eye } from 'lucide-react';
import { Employee, AttendanceRecord } from '../types';

interface EmployeeDirectoryProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  onAddEmployee: (emp: Employee) => void;
  onUpdateEmployee: (emp: Employee) => void;
  onDeleteEmployee?: (id: string) => void;
  onSelectEmployee?: (emp: Employee) => void;
  readOnly?: boolean;
}

export const EmployeeDirectory: React.FC<EmployeeDirectoryProps> = ({
  employees,
  attendanceRecords,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onSelectEmployee,
  readOnly = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [officeFilter, setOfficeFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  // Form states (without NIK and email)
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('General');
  const [role, setRole] = useState('Staff');
  const [office, setOffice] = useState('Tekno');

  const filteredEmployees = employees.filter((e) => {
    const matchesSearch =
      e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (e.office || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = deptFilter === 'all' || e.department === deptFilter;
    const matchesOffice = officeFilter === 'all' || (e.office || 'Tekno') === officeFilter;
    return matchesSearch && matchesDept && matchesOffice;
  });

  const handleOpenAdd = () => {
    if (readOnly) return;
    setName('');
    setDepartment('General');
    setRole('Staff');
    setOffice('Tekno');
    setShowAddModal(true);
  };

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !name.trim()) return;

    const newEmp: Employee = {
      id: `emp-${Date.now()}`,
      nip: '',
      name: name.trim(),
      email: `${name.toLowerCase().replace(/\s+/g, '.')}@titusindo.com`,
      department,
      role: role.trim() || 'Staff',
      office,
      avatar: '',
      active: true,
      joinDate: new Date().toISOString().slice(0, 10),
    };

    onAddEmployee(newEmp);
    setShowAddModal(false);
  };

  const handleOpenEdit = (emp: Employee) => {
    if (readOnly) return;
    setEditingEmployee(emp);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !editingEmployee) return;
    onUpdateEmployee(editingEmployee);
    setEditingEmployee(null);
  };

  // Helper to compute attendance stats for employee
  const getEmployeeStats = (empId: string) => {
    const empRecords = attendanceRecords.filter((r) => r.employeeId === empId);
    const presentCount = empRecords.filter((r) => r.status === 'tepat_waktu').length;
    return { presentCount, totalRecords: empRecords.length };
  };

  return (
    <div className="space-y-6">
      {/* Search and Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            Daftar & Direktori Karyawan
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Total {employees.length} karyawan aktif terdaftar dalam sistem absensi kerja Senin - Jumat
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari karyawan / kantor..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="all">Semua Departemen</option>
            <option value="General">General</option>
            <option value="Logstic/WO">Logstic/WO</option>
            <option value="Sales">Sales</option>
          </select>

          <select
            value={officeFilter}
            onChange={(e) => setOfficeFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="all">Semua Kantor</option>
            <option value="Tekno">Kantor Tekno</option>
            <option value="Semarang">Cabang Semarang</option>
            <option value="Surabaya">Cabang Surabaya</option>
          </select>

          {!readOnly ? (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Karyawan</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold shrink-0">
              <Eye className="w-3.5 h-3.5 text-sky-600" />
              <span>Mode Tamu (Read-Only)</span>
            </span>
          )}
        </div>
      </div>

      {/* Employee Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredEmployees.map((emp) => {
          const stats = getEmployeeStats(emp.id);
          return (
            <div
              key={emp.id}
              className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 font-bold text-base flex items-center justify-center shrink-0">
                    {emp.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                  </div>
                  {!readOnly && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(emp)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                        title="Ubah Data"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {onDeleteEmployee && (
                        <button
                          type="button"
                          onClick={() => onDeleteEmployee(emp.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Hapus Karyawan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-3">
                  <h4 className="text-sm font-bold text-slate-900 leading-snug">
                    {emp.name}
                  </h4>
                  <p className="text-xs text-blue-600 font-medium">{emp.role}</p>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {emp.department}
                  </p>
                  <div className="mt-1.5">
                    <span className="inline-block text-[10px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      Kantor: {emp.office || 'Tekno'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Attendance Track Summary & Quick Action */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 -mx-5 -mb-5 p-3 rounded-b-xl space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 dark:text-zinc-400">Total Hadir:</span>
                  <div className="flex items-center gap-1.5 font-mono tabular-nums">
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{stats.presentCount} Hari</span>
                  </div>
                </div>

                {onSelectEmployee && (
                  <button
                    type="button"
                    onClick={() => onSelectEmployee(emp)}
                    className="w-full text-center text-xs font-bold text-blue-700 dark:text-blue-400 hover:underline pt-1 border-t border-slate-200/60 dark:border-zinc-800 block cursor-pointer"
                  >
                    Buka Profil & Presensi Lengkap →
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Employee Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-bold text-slate-900">Tambah Karyawan Baru</h4>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdd} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Muhammad Rizky"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Divisi / Departemen</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                >
                  <option value="General">General</option>
                  <option value="Logstic/WO">Logstic/WO</option>
                  <option value="Sales">Sales</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Kantor / Cabang Penempatan</label>
                <select
                  value={office}
                  onChange={(e) => setOffice(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                >
                  <option value="Tekno">Tekno (Kantor Pusat Taman Tekno Blok L2 No. 6-7)</option>
                  <option value="Semarang">Semarang (Kantor Cabang)</option>
                  <option value="Surabaya">Surabaya (Kantor Cabang)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Jabatan / Posisi</label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Contoh: Frontend Engineer"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors shadow-xs cursor-pointer"
                >
                  Simpan Karyawan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editingEmployee && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-bold text-slate-900">Ubah Data Karyawan</h4>
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={editingEmployee.name}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Divisi / Departemen</label>
                <select
                  value={editingEmployee.department}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, department: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                >
                  <option value="General">General</option>
                  <option value="Logstic/WO">Logstic/WO</option>
                  <option value="Sales">Sales</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Kantor / Penempatan</label>
                <select
                  value={editingEmployee.office || 'Tekno'}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, office: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                >
                  <option value="Tekno">Tekno</option>
                  <option value="Semarang">Semarang</option>
                  <option value="Surabaya">Surabaya</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Jabatan</label>
                <input
                  type="text"
                  value={editingEmployee.role}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, role: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingEmployee(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors shadow-xs cursor-pointer"
                >
                  Perbarui Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
