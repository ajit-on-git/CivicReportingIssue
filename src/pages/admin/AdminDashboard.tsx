import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusText, PriorityText, formatShortDate } from '../../components/common/StatusText';
import adminService from '../../services/adminService';
import { extractErrorMessage } from '../../services/api';
import type { AnalyticsSummary } from '../../types';

export function AdminDashboard() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminService
      .getDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load municipal dashboard.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const counts = data?.counts;

  const statItems = [
    { label: 'Total Complaints', value: counts?.total ?? 0, tone: 'text-slate-900' },
    { label: 'Pending Review', value: counts?.pending ?? 0, tone: 'text-amber-700' },
    { label: 'Verified', value: counts?.verified ?? 0, tone: 'text-sky-800' },
    { label: 'Assigned', value: counts?.assigned ?? 0, tone: 'text-indigo-800' },
    { label: 'In Progress', value: counts?.in_progress ?? 0, tone: 'text-[#0F2544]' },
    { label: 'Resolved', value: counts?.resolved ?? 0, tone: 'text-[#15803D]' },
    { label: 'Rejected', value: counts?.rejected ?? 0, tone: 'text-red-700' },
    {
      label: 'Avg. Resolution',
      value: data?.averageResolutionHours ? `${data.averageResolutionHours}h` : '—',
      tone: 'text-slate-900',
    },
  ];

  return (
    <DashboardLayout
      title="Municipal Operations Dashboard"
      subtitle="Live complaint intake, verification queues, and department performance"
      actions={
        <Link
          to="/admin/complaints"
          className="px-4 py-2 text-sm font-medium text-white bg-[#0F2544] rounded-md hover:bg-[#173560] whitespace-nowrap"
        >
          Manage Queue
        </Link>
      }
    >
      {error && (
        <div className="mb-6 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* 8-Metric Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statItems.map((item) => (
          <div key={item.label} className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className={`mt-2 text-2xl font-bold font-mono tabular-nums ${item.tone}`}>
              {loading ? '—' : item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Department Performance & Workforce Summary */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Department Workload</h2>
              <p className="text-xs text-slate-500">Complaints grouped by assigned municipal department</p>
            </div>
            <Link
              to="/admin/analytics"
              className="text-xs font-semibold text-[#0F2544] hover:underline whitespace-nowrap"
            >
              Full Analytics
            </Link>
          </div>

          <div className="h-72 w-full">
            {loading ? (
              <div className="h-full bg-slate-50 rounded animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.departmentStats || []} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 18)}…` : v)}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="pending" name="Pending / Verified" fill="#D97706" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="inProgress" name="Assigned / Active" fill="#0F2544" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="resolved" name="Resolved" fill="#15803D" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Operational Capacity</h2>
            <p className="text-xs text-slate-500 mt-0.5">Live counts from system directory</p>

            <dl className="mt-5 divide-y divide-slate-200 text-sm">
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">Municipal Departments</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {loading ? '—' : data?.departmentsCount ?? 0}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">Field Workers</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {loading ? '—' : data?.workersCount ?? 0}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">Registered Citizens</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {loading ? '—' : data?.citizensCount ?? 0}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">SLA Compliance</dt>
                <dd
                  className={`font-mono font-semibold tabular-nums ${
                    (data?.slaMetrics?.slaComplianceRate ?? 100) >= 80
                      ? 'text-[#15803D]'
                      : 'text-red-700'
                  }`}
                >
                  {loading ? '—' : `${data?.slaMetrics?.slaComplianceRate ?? 100}%`}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">SLA Overdue</dt>
                <dd
                  className={`font-mono font-semibold tabular-nums ${
                    (data?.slaMetrics?.overdueCount ?? 0) > 0 ? 'text-red-700' : 'text-slate-900'
                  }`}
                >
                  {loading ? '—' : data?.slaMetrics?.overdueCount ?? 0}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between">
                <dt className="text-slate-600">Citizen Rating</dt>
                <dd className="font-mono font-semibold text-[#15803D] tabular-nums">
                  {loading
                    ? '—'
                    : data?.feedbackCount
                    ? `${data.averageRating} / 5 (${data.feedbackCount})`
                    : 'No ratings yet'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col gap-2">
            <Link
              to="/admin/workers"
              className="w-full text-center px-3.5 py-2 text-xs font-semibold text-[#0F2544] bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100"
            >
              Manage Field Workers
            </Link>
            <Link
              to="/admin/departments"
              className="w-full text-center px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              Manage Departments
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Complaints Table */}
      <section className="mt-6 bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Recent Incoming Complaints</h2>
          <Link
            to="/admin/complaints"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2544] hover:underline"
          >
            <span>Open Full Queue</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Issue</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Worker</th>
                <th className="px-4 py-3 text-right">Date</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(data?.recentComplaints || []).length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                    No incoming complaints recorded yet.
                  </td>
                </tr>
              ) : (
                (data?.recentComplaints || []).map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {c.complaintId}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 max-w-xs truncate">
                      {c.title}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{c.category}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <PriorityText priority={c.priority} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText status={c.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {c.assignedWorker?.name || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(c.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        to={`/admin/complaints?inspect=${encodeURIComponent(c._id)}`}
                        className="text-xs font-semibold text-[#0F2544] hover:underline"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardLayout>
  );
}

export default AdminDashboard;
