import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Download } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { SlaBadge } from '../../components/common/SlaBadge';
import { PriorityText } from '../../components/common/StatusText';
import adminService from '../../services/adminService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { downloadAdminAnalyticsPdf } from '../../utils/reportExport';
import type { AnalyticsSummary } from '../../types';

export function AdminAnalyticsPage() {
  const { showToast } = useToast();
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminService
      .getAnalytics()
      .then((res) => {
        if (active) setAnalytics(res);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load analytics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const resolutionRate =
    analytics && analytics.counts.total > 0
      ? Math.round((analytics.counts.resolved / analytics.counts.total) * 100)
      : 0;
  const slaCompliance = analytics?.slaMetrics?.slaComplianceRate ?? 100;
  const overdueCount = analytics?.slaMetrics?.overdueCount ?? 0;
  const totalUpvotes = analytics?.slaMetrics?.totalUpvotes ?? 0;
  const overdueComplaints = analytics?.slaMetrics?.overdueComplaints || [];

  return (
    <DashboardLayout
      title="Municipal Analytics & SLA Reports"
      subtitle="Data-driven metrics, SLA compliance monitoring, and exportable executive reports"
      actions={
        analytics && (
          <button
            type="button"
            onClick={() => {
              downloadAdminAnalyticsPdf(analytics);
              showToast('Analytics & SLA report downloaded as PDF.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Report PDF</span>
          </button>
        )
      }
    >
      {error && (
        <div className="mb-6 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Top Performance & SLA KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Resolution Rate</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#15803D]">
            {loading ? '—' : `${resolutionRate}%`}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">SLA Compliance</p>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              slaCompliance >= 80 ? 'text-[#15803D]' : 'text-red-700'
            }`}
          >
            {loading ? '—' : `${slaCompliance}%`}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Overdue (SLA Breach)</p>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              overdueCount > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {loading ? '—' : overdueCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Avg. Resolution</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {loading
              ? '—'
              : analytics?.averageResolutionHours
              ? `${analytics.averageResolutionHours}h`
              : '0h'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Citizen Upvotes</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0F2544]">
            {loading ? '—' : totalUpvotes}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Avg. Rating</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {loading ? '—' : analytics?.feedbackCount ? `${analytics.averageRating} / 5` : '—'}
          </p>
        </div>
      </div>

      {/* Overdue / Escalated SLA Watchlist */}
      {!loading && overdueComplaints.length > 0 && (
        <section className="mb-6 bg-white border border-red-200 rounded-lg overflow-hidden">
          <div className="px-6 py-3.5 bg-red-50 border-b border-red-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-700 shrink-0" />
              <h2 className="text-sm font-semibold text-red-900">
                SLA Overdue &amp; Auto-Escalated Complaints ({overdueCount})
              </h2>
            </div>
            <Link
              to="/admin/complaints"
              className="text-xs font-semibold text-red-800 hover:underline whitespace-nowrap"
            >
              Open Triage Queue
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {overdueComplaints.map((c) => (
              <div
                key={c._id}
                className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-sm hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <span className="font-mono text-xs font-semibold text-slate-600 mr-2">
                    {c.complaintId}
                  </span>
                  <span className="font-medium text-slate-900">{c.title}</span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {c.department?.name || 'Unassigned'} ·{' '}
                    <PriorityText priority={c.priority} /> Priority
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <SlaBadge complaint={c} />
                  <Link
                    to={`/admin/complaints?inspect=${encodeURIComponent(c._id)}`}
                    className="px-3 py-1.5 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded hover:bg-slate-200"
                  >
                    Inspect
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 7-day trend */}
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-base font-semibold text-slate-900">7-Day Intake vs. Resolution</h2>
          <p className="text-xs text-slate-500 mb-4">Daily civic complaints reported and closed</p>
          <div className="h-72 w-full">
            {loading ? (
              <div className="h-full bg-slate-50 rounded animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics?.dailyTrend || []} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area
                    type="monotone"
                    dataKey="reported"
                    name="Reported"
                    stroke="#0F2544"
                    fill="#0F2544"
                    fillOpacity={0.14}
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#15803D"
                    fill="#15803D"
                    fillOpacity={0.18}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Category distribution */}
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-base font-semibold text-slate-900">Complaints by Category</h2>
          <p className="text-xs text-slate-500 mb-4">Distribution across municipal issue types</p>
          <div className="h-72 w-full">
            {loading ? (
              <div className="h-full bg-slate-50 rounded animate-pulse" />
            ) : (analytics?.categoryStats || []).length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500 bg-slate-50 rounded">
                Category metrics will appear once citizen complaints are submitted.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics?.categoryStats || []}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={150}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip />
                  <Bar dataKey="count" name="Complaints" fill="#0F2544" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Department table breakdown */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Department Performance Ledger</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Pending / Verified</th>
                  <th className="px-4 py-3 text-right">Assigned / Active</th>
                  <th className="px-4 py-3 text-right">SLA Overdue</th>
                  <th className="px-4 py-3 text-right">Resolved</th>
                  <th className="px-4 py-3 text-right">Completion %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(analytics?.departmentStats || []).map((d) => {
                  const pct = d.total > 0 ? Math.round((d.resolved / d.total) * 100) : 0;
                  return (
                    <tr key={d.departmentId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">{d.name}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{d.total}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">
                        {d.pending}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F2544]">
                        {d.inProgress}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums font-semibold ${
                          (d.overdue ?? 0) > 0 ? 'text-red-700' : 'text-slate-400'
                        }`}
                      >
                        {d.overdue ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#15803D]">
                        {d.resolved}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                        {pct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default AdminAnalyticsPage;
