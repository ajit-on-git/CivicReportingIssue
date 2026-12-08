import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, PlusCircle } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusText, PriorityText, formatShortDate } from '../../components/common/StatusText';
import { SafeImage } from '../../components/common/SafeImage';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import complaintService from '../../services/complaintService';
import { extractErrorMessage } from '../../services/api';
import { ISSUE_CATEGORIES, type Complaint, type PaginationMeta } from '../../types';

export function MyComplaintsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 9,
    totalPages: 1,
  });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await complaintService.getMyComplaints({
        search: search || undefined,
        status,
        category,
        page,
        limit: 9,
      });
      setComplaints(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch your complaints.'));
    } finally {
      setLoading(false);
    }
  }, [search, status, category, page]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  return (
    <DashboardLayout
      title="My Complaints"
      subtitle="Search, filter, and track all civic issues submitted under your account"
      actions={
        <Link
          to="/citizen/report"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F2544] rounded-md hover:bg-[#173560] whitespace-nowrap"
        >
          <PlusCircle className="h-4 w-4" />
          <span>New Report</span>
        </Link>
      }
    >
      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 mb-6 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by Complaint ID, title, or address..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:border-[#0F2544] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending Review</option>
          <option value="verified">Verified</option>
          <option value="assigned">Assigned</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="rejected">Rejected</option>
        </select>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-700"
        >
          <option value="all">All Categories</option>
          {ISSUE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-6 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : complaints.length === 0 ? (
        <EmptyState
          title="No matching complaints found"
          description="Try clearing your search filters or report a new civic issue in your neighborhood."
          action={
            <Link
              to="/citizen/report"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560]"
            >
              Report Civic Issue
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {complaints.map((c) => (
              <Link
                key={c._id}
                to={`/citizen/complaints/${c._id}`}
                className="group bg-white border border-slate-200 rounded-lg overflow-hidden hover:border-slate-300 transition-colors flex flex-col"
              >
                <SafeImage
                  src={c.image}
                  alt={c.title}
                  className="w-full h-44 object-cover"
                  fallbackLabel={c.category}
                />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-600">{c.complaintId}</span>
                      <StatusText status={c.status} />
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-slate-900 group-hover:text-[#0F2544] line-clamp-2">
                      {c.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {c.category} · <PriorityText priority={c.priority} /> Priority
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate max-w-[65%]">
                      {c.department?.name || 'Pending department'}
                    </span>
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      {formatShortDate(c.createdAt)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-6">
            <Pagination pagination={pagination} onPageChange={setPage} />
          </div>
        </>
      )}
    </DashboardLayout>
  );
}

export default MyComplaintsPage;
