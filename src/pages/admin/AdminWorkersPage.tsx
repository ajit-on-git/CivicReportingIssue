import React, { useCallback, useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { EmptyState } from '../../components/common/EmptyState';
import adminService from '../../services/adminService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { DepartmentSummary, User } from '../../types';

export function AdminWorkersPage() {
  const { showToast } = useToast();
  const [workers, setWorkers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    departmentId: '',
    password: '',
  });
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [workerList, deptRes] = await Promise.all([
        adminService.getWorkers(),
        adminService.getDepartments(),
      ]);
      setWorkers(workerList);
      setDepartments(deptRes.departments);
      if (deptRes.departments.length > 0) {
        setForm((prev) => ({
          ...prev,
          departmentId: prev.departmentId || deptRes.departments[0]._id,
        }));
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load field workers.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) {
      showToast('Worker password must be at least 8 characters.', 'error');
      return;
    }
    setCreating(true);
    try {
      const created = await adminService.createWorker(form);
      showToast(`Field worker account created for ${created.name}.`, 'success');
      setForm((prev) => ({
        name: '',
        email: '',
        phone: '',
        departmentId: prev.departmentId,
        password: '',
      }));
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to create field worker account.'), 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardLayout
      title="Field Workers Directory"
      subtitle="Provision authorized field worker credentials and monitor active repair loads"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 h-48 animate-pulse" />
          ) : workers.length === 0 ? (
            <EmptyState
              title="No field workers registered yet"
              description="Use the form on the right to provision field engineering or sanitation worker accounts. Workers can immediately log in using those credentials."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Worker</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3 text-right">Active</th>
                    <th className="px-4 py-3 text-right">Resolved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {workers.map((w) => (
                    <tr key={w._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{w.name}</p>
                        <p className="text-xs text-slate-500">{w.email}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {w.department?.name || 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 font-mono text-xs whitespace-nowrap">
                        {w.phone || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#0F2544]">
                        {w.stats?.activeTasks ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#15803D]">
                        {w.stats?.resolvedTasks ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          <form
            onSubmit={handleCreateWorker}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 sticky top-24"
          >
            <h2 className="text-base font-semibold text-slate-900">Create Field Worker</h2>
            <p className="text-xs text-slate-500">
              Field workers cannot self-register. Provision their account and share credentials securely.
            </p>

            <div>
              <label htmlFor="w-name" className="block text-xs font-medium text-slate-700">
                Full name
              </label>
              <input
                id="w-name"
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Rajesh Kulkarni"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="w-email" className="block text-xs font-medium text-slate-700">
                Official email
              </label>
              <input
                id="w-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="rajesh.roads@civicconnect.gov.in"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="w-phone" className="block text-xs font-medium text-slate-700">
                Mobile number
              </label>
              <input
                id="w-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98221 44011"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="w-dept" className="block text-xs font-medium text-slate-700">
                Department
              </label>
              <select
                id="w-dept"
                required
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="w-pass" className="block text-xs font-medium text-slate-700">
                Initial password (min 8 chars)
              </label>
              <input
                id="w-pass"
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] disabled:opacity-60"
            >
              {creating ? 'Creating Account...' : 'Create Worker Account'}
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default AdminWorkersPage;
