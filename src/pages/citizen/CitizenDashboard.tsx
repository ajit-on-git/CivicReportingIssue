import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PlusCircle, ArrowRight } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusText, formatShortDate } from '../../components/common/StatusText';
import { EmptyState } from '../../components/common/EmptyState';
import { ComplaintsMap } from '../../components/maps/ComplaintsMap';
import complaintService from '../../services/complaintService';
import { extractErrorMessage } from '../../services/api';
import type { Complaint } from '../../types';

export function CitizenDashboard() {
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    complaintService
      .getMyComplaints({ page: 1, limit: 50 })
      .then((res) => {
        if (active) setComplaints(res.items);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load your complaints.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const total = complaints.length;
  const pendingCount = complaints.filter((c) => ['pending', 'verified'].includes(c.status)).length;
  const activeCount = complaints.filter((c) => ['assigned', 'in_progress'].includes(c.status)).length;
  const resolvedCount = complaints.filter((c) => c.status === 'resolved').length;

  return (
    <DashboardLayout
      title="Citizen Dashboard"
      subtitle="Track your reported civic issues and resolution progress"
      actions={
        <Link
          to="/citizen/report"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F2544] rounded-md hover:bg-[#173560] transition-colors whitespace-nowrap"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Report Issue</span>
        </Link>
      }
    >
      {error && (
        <div className="mb-6 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Total Reported</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {loading ? '—' : total}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Pending / Verified</p>
          <p className="mt-2 text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {loading ? '—' : pendingCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Assigned / In Progress</p>
          <p className="mt-2 text-2xl font-bold text-[#0F2544] font-mono tabular-nums">
            {loading ? '—' : activeCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Resolved</p>
          <p className="mt-2 text-2xl font-bold text-[#15803D] font-mono tabular-nums">
            {loading ? '—' : resolvedCount}
          </p>
        </div>
      </div>

      {/* Recent Complaints */}
      <section className="mt-8">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-base font-semibold text-slate-900">Your Recent Complaints</h2>
          {complaints.length > 0 && (
            <Link
              to="/citizen/complaints"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2544] hover:underline whitespace-nowrap"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : complaints.length === 0 ? (
          <EmptyState
            title="No complaints reported yet"
            description="Submit your first geo-tagged civic issue with a photo so municipal teams can inspect and resolve it."
            action={
              <Link
                to="/citizen/report"
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560]"
              >
                Report Your First Issue
              </Link>
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Complaint ID</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Submitted</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {complaints.slice(0, 6).map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {c.complaintId}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 max-w-xs truncate">
                      {c.title}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{c.category}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {c.department?.name || 'Pending assignment'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText status={c.status} />
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(c.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        to={`/citizen/complaints/${c._id}`}
                        className="text-xs font-semibold text-[#0F2544] hover:underline"
                      >
                        Track
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Personal Issues Map */}
      {complaints.length > 0 && (
        <section className="mt-8 bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">My Reported Locations</h2>
          <p className="text-xs text-slate-500 mb-4">
            Click any marker to inspect its status or jump straight to its full timeline.
          </p>
          <ComplaintsMap
            complaints={complaints}
            heightClass="h-[340px]"
            onSelectComplaint={(c) => navigate(`/citizen/complaints/${c._id}`)}
          />
        </section>
      )}
    </DashboardLayout>
  );
}

export default CitizenDashboard;
