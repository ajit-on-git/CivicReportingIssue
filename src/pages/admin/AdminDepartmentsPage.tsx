import React, { useCallback, useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import adminService from '../../services/adminService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ISSUE_CATEGORIES, type DepartmentSummary } from '../../types';

export function AdminDepartmentsPage() {
  const { showToast } = useToast();
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getDepartments();
      setDepartments(res.departments);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load departments.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminService.createDepartment({
        name,
        description,
        categories: selectedCategories,
      });
      showToast(`Department "${name}" created.`, 'success');
      setName('');
      setDescription('');
      setSelectedCategories([]);
      await loadDepartments();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not create department.'), 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardLayout
      title="Municipal Departments"
      subtitle="Configure operational departments and map civic issue categories"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 h-48 animate-pulse" />
          ) : (
            departments.map((dept) => (
              <div
                key={dept._id}
                className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">{dept.name}</h2>
                  <p className="text-xs font-mono tabular-nums text-slate-500">
                    {dept.workerCount ?? 0} workers · {dept.complaintCount ?? 0} complaints
                  </p>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{dept.description}</p>
                {dept.categories && dept.categories.length > 0 && (
                  <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                    Categories: {dept.categories.join(' · ')}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5">
          <form
            onSubmit={handleCreate}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 sticky top-24"
          >
            <h2 className="text-base font-semibold text-slate-900">Add New Department</h2>
            <div>
              <label htmlFor="dept-name" className="block text-xs font-medium text-slate-700">
                Department Name
              </label>
              <input
                id="dept-name"
                type="text"
                required
                minLength={3}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Parks & Public Spaces Division"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="dept-desc" className="block text-xs font-medium text-slate-700">
                Responsibilities &amp; Scope
              </label>
              <textarea
                id="dept-desc"
                rows={3}
                required
                minLength={10}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe civic assets and maintenance tasks managed by this division..."
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-2">
                Assigned Issue Categories
              </span>
              <div className="space-y-2">
                {ISSUE_CATEGORIES.map((cat) => (
                  <label key={cat} className="flex items-center gap-2.5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(cat)}
                      onChange={() => toggleCategory(cat)}
                      className="rounded border-slate-300 text-[#0F2544]"
                    />
                    <span>{cat}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] disabled:opacity-60"
            >
              {creating ? 'Creating...' : 'Create Department'}
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default AdminDepartmentsPage;
