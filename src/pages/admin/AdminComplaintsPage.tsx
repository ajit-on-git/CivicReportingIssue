import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, FileSpreadsheet, Search, ThumbsUp, X } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  StatusText,
  PriorityText,
  formatShortDate,
  formatDateTime,
} from '../../components/common/StatusText';
import { SlaBadge } from '../../components/common/SlaBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { BeforeAfterComparison } from '../../components/complaints/BeforeAfterComparison';
import { ComplaintTimeline } from '../../components/complaints/ComplaintTimeline';
import { ComplaintsMap } from '../../components/maps/ComplaintsMap';
import complaintService from '../../services/complaintService';
import adminService from '../../services/adminService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { downloadAdminComplaintsPdf, triggerBlobDownload } from '../../utils/reportExport';
import {
  ISSUE_CATEGORIES,
  type Complaint,
  type ComplaintPriority,
  type DepartmentSummary,
  type PaginationMeta,
  type User,
} from '../../types';

export function AdminComplaintsPage() {
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1,
  });
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [workers, setWorkers] = useState<User[]>([]);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'upvotes' | 'sla' | 'priority'>('newest');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Triage drawer state
  const [selected, setSelected] = useState<Complaint | null>(null);
  const [triagePriority, setTriagePriority] = useState<ComplaintPriority>('medium');
  const [verifyRemarks, setVerifyRemarks] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  // Assignment form state
  const [assignDepartmentId, setAssignDepartmentId] = useState('');
  const [assignWorkerId, setAssignWorkerId] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await complaintService.getAllComplaints({
        search: search || undefined,
        status: statusFilter,
        category: categoryFilter,
        priority: priorityFilter,
        sortBy,
        overdueOnly: overdueOnly || undefined,
        page,
        limit: 12,
      });
      setComplaints(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch complaints.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, categoryFilter, priorityFilter, sortBy, overdueOnly, page]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  useEffect(() => {
    Promise.all([adminService.getDepartments(), adminService.getWorkers()])
      .then(([deptRes, workerList]) => {
        setDepartments(deptRes.departments);
        setWorkers(workerList);
      })
      .catch(() => {});
  }, []);

  const [searchParams, setSearchParams] = useSearchParams();
  const inspectParam = searchParams.get('inspect');

  const openComplaintModal = useCallback(
    (c: Complaint) => {
      setSelected(c);
      setTriagePriority(c.priority);
      setVerifyRemarks('');
      setRejectionReason('');
      setShowRejectBox(false);
      setAssignDepartmentId(c.department?._id || departments[0]?._id || '');
      setAssignWorkerId(c.assignedWorker?._id || '');
      setAssignRemarks('');
    },
    [departments]
  );

  useEffect(() => {
    if (!inspectParam) return;
    const match = complaints.find((c) => c._id === inspectParam || c.complaintId === inspectParam);
    if (match) {
      openComplaintModal(match);
      setSearchParams({}, { replace: true });
      return;
    }
    complaintService
      .getComplaintById(inspectParam)
      .then((item) => {
        openComplaintModal(item);
        setSearchParams({}, { replace: true });
      })
      .catch(() => {});
  }, [inspectParam, complaints, openComplaintModal, setSearchParams]);

  const handleVerify = async () => {
    if (!selected) return;
    setActionBusy(true);
    try {
      const updated = await complaintService.updateStatus(selected._id, {
        status: 'verified',
        priority: triagePriority,
        remarks: verifyRemarks || 'Verified by municipal administrator.',
      });
      setSelected(updated);
      showToast(`Complaint ${updated.complaintId} verified.`, 'success');
      await loadComplaints();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to verify complaint.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (rejectionReason.trim().length < 5) {
      showToast('Please enter a rejection reason of at least 5 characters.', 'error');
      return;
    }
    setActionBusy(true);
    try {
      const updated = await complaintService.updateStatus(selected._id, {
        status: 'rejected',
        rejectionReason: rejectionReason.trim(),
      });
      setSelected(updated);
      setShowRejectBox(false);
      showToast(`Complaint ${updated.complaintId} rejected.`, 'info');
      await loadComplaints();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to reject complaint.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!assignDepartmentId || !assignWorkerId) {
      showToast('Please select both a department and a field worker.', 'error');
      return;
    }
    setActionBusy(true);
    try {
      const updated = await complaintService.assignComplaint(selected._id, {
        departmentId: assignDepartmentId,
        workerId: assignWorkerId,
        priority: triagePriority,
        remarks: assignRemarks,
      });
      setSelected(updated);
      showToast(`Complaint ${updated.complaintId} dispatched to field worker.`, 'success');
      await loadComplaints();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to assign complaint.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const matchingWorkers = assignDepartmentId
    ? workers.filter((w) => w.department?._id === assignDepartmentId)
    : workers;
  const selectableWorkers = matchingWorkers.length > 0 ? matchingWorkers : workers;

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await complaintService.exportCsv({
        search: search || undefined,
        status: statusFilter,
        category: categoryFilter,
        priority: priorityFilter,
        sortBy,
        overdueOnly: overdueOnly || undefined,
      });
      triggerBlobDownload(blob, `civicconnect-complaints-${new Date().toISOString().slice(0, 10)}.csv`);
      showToast('Complaint queue exported to CSV.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to export CSV.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const res = await complaintService.getAllComplaints({
        search: search || undefined,
        status: statusFilter,
        category: categoryFilter,
        priority: priorityFilter,
        sortBy,
        overdueOnly: overdueOnly || undefined,
        page: 1,
        limit: 200,
      });
      const summary = [
        statusFilter !== 'all' ? `Status: ${statusFilter}` : 'All Statuses',
        overdueOnly ? 'Overdue SLA Only' : '',
        `Sort: ${sortBy}`,
      ]
        .filter(Boolean)
        .join(' · ');
      downloadAdminComplaintsPdf(res.items, summary);
      showToast('Complaint report downloaded as PDF.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to export PDF report.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <DashboardLayout
      title="Complaint Management Queue"
      subtitle="Verify incoming reports, prioritize by citizen upvotes & SLA deadlines, and dispatch workers"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      }
    >
      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 mb-6 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, title, address..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:border-[#0F2544] focus:outline-none"
            />
          </div>

          <select
            aria-label="Status filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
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
            aria-label="Category filter"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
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

          <select
            aria-label="Priority filter"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-700"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Sort complaints by"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as 'newest' | 'upvotes' | 'sla' | 'priority');
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-700 font-medium"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="upvotes">Sort: Highest Upvotes</option>
            <option value="sla">Sort: Urgent SLA First</option>
            <option value="priority">Sort: Highest Priority</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => {
                setOverdueOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-red-700 focus:ring-red-600"
            />
            <span className="font-medium">Show SLA overdue / escalated complaints only</span>
          </label>
          <span className="text-slate-500 font-mono tabular-nums">
            {pagination.total} matching record{pagination.total === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-11 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : complaints.length === 0 ? (
        <EmptyState
          title="No complaints match your filters"
          description="Adjust your search term or status filter to view other civic complaints."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Complaint ID</th>
                  <th className="px-4 py-3">Issue &amp; Reporter</th>
                  <th className="px-4 py-3">Department / Worker</th>
                  <th className="px-4 py-3">Priority &amp; Upvotes</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">SLA Target</th>
                  <th className="px-4 py-3 text-right">Date</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {complaints.map((c) => (
                  <tr
                    key={c._id}
                    className={`hover:bg-slate-50 ${c.isOverdue ? 'bg-red-50/35' : ''}`}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {c.complaintId}
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-medium text-slate-900 truncate">{c.title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {c.category} · {c.reportedBy?.name || 'Citizen'}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-slate-800 text-xs font-medium">
                        {c.department?.name || 'Unassigned'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {c.assignedWorker?.name || 'No worker'}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        <PriorityText priority={c.priority} />
                        <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500">
                          <ThumbsUp className="h-3 w-3 text-[#0F2544]" />
                          {c.upvoteCount ?? 0}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText status={c.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <SlaBadge complaint={c} compact />
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(c.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openComplaintModal(c)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded hover:bg-slate-200 transition-colors"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination pagination={pagination} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Triage & Dispatch Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl bg-white rounded-lg border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold text-slate-500">
                  {selected.complaintId} · Reported {formatDateTime(selected.createdAt)}
                </p>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">{selected.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close inspection panel"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="space-y-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <StatusText status={selected.status} />
                    <span aria-hidden="true">·</span>
                    <PriorityText priority={selected.priority} />
                    <span aria-hidden="true">·</span>
                    <SlaBadge complaint={selected} />
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0F2544]">
                      <ThumbsUp className="h-3.5 w-3.5" />
                      {selected.upvoteCount ?? 0} upvotes
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-600">{selected.category}</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{selected.description}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-200">
                    <p>
                      <strong className="text-slate-800">Reporter:</strong>{' '}
                      {selected.reportedBy?.name || 'Citizen'}
                      {selected.reportedBy?.phone ? ` · ${selected.reportedBy.phone}` : ''}
                    </p>
                    <p>
                      <strong className="text-slate-800">Address:</strong>{' '}
                      {selected.address || 'Pinned on map'}
                    </p>
                    <p className="font-mono">
                      {selected.location.coordinates[1].toFixed(5)},{' '}
                      {selected.location.coordinates[0].toFixed(5)}
                    </p>
                  </div>
                </div>

                <BeforeAfterComparison
                  beforeImage={selected.image}
                  afterImage={selected.resolutionImage}
                  status={selected.status}
                  title={selected.title}
                />
              </div>

              {/* Action Panel: Verify / Reject */}
              {selected.status === 'pending' && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Step 1: Verify or Reject Complaint
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Set Priority</label>
                      <select
                        value={triagePriority}
                        onChange={(e) => setTriagePriority(e.target.value as ComplaintPriority)}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Verification remarks (optional)
                      </label>
                      <input
                        type="text"
                        value={verifyRemarks}
                        onChange={(e) => setVerifyRemarks(e.target.value)}
                        placeholder="Confirmed photographic evidence"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleVerify}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-md hover:bg-[#166534] disabled:opacity-60"
                    >
                      {actionBusy ? 'Saving...' : 'Verify Complaint'}
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setShowRejectBox((v) => !v)}
                      className="px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50"
                    >
                      Reject Complaint
                    </button>
                  </div>

                  {showRejectBox && (
                    <form onSubmit={handleReject} className="pt-3 border-t border-slate-200 space-y-3">
                      <label className="block text-xs font-medium text-red-800">
                        Rejection reason (visible to citizen)
                      </label>
                      <textarea
                        rows={2}
                        required
                        minLength={5}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g., Duplicate report already being serviced under CC-2026-410655"
                        className="w-full rounded-md border border-red-300 bg-white px-3 py-2 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800 disabled:opacity-60"
                      >
                        Confirm Rejection
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Action Panel: Assign Department & Worker */}
              {['verified', 'assigned'].includes(selected.status) && (
                <form
                  onSubmit={handleAssign}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {selected.status === 'verified'
                        ? 'Step 2: Assign Department & Field Worker'
                        : 'Reassign Department or Field Worker'}
                    </h3>
                    {workers.length === 0 && (
                      <Link
                        to="/admin/workers"
                        className="text-xs font-semibold text-[#0F2544] hover:underline"
                      >
                        Create Field Worker First
                      </Link>
                    )}
                  </div>

                  {workers.length === 0 ? (
                    <p className="text-sm text-amber-800">
                      No field worker accounts exist yet. Create a worker account in the{' '}
                      <Link to="/admin/workers" className="underline font-semibold">
                        Field Workers
                      </Link>{' '}
                      directory before dispatching this complaint.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700">
                            Department
                          </label>
                          <select
                            required
                            value={assignDepartmentId}
                            onChange={(e) => {
                              setAssignDepartmentId(e.target.value);
                              setAssignWorkerId('');
                            }}
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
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
                          <label className="block text-xs font-medium text-slate-700">
                            Field Worker
                          </label>
                          <select
                            required
                            value={assignWorkerId}
                            onChange={(e) => setAssignWorkerId(e.target.value)}
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            <option value="">Select worker</option>
                            {selectableWorkers.map((w) => (
                              <option key={w._id} value={w._id}>
                                {w.name} ({w.stats?.activeTasks ?? 0} active)
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700">
                            Priority
                          </label>
                          <select
                            value={triagePriority}
                            onChange={(e) => setTriagePriority(e.target.value as ComplaintPriority)}
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="critical">Critical</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Dispatch instructions (optional)
                        </label>
                        <input
                          type="text"
                          value={assignRemarks}
                          onChange={(e) => setAssignRemarks(e.target.value)}
                          placeholder="Inspect site within 24 hours and upload repair photo"
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] disabled:opacity-60"
                        >
                          {actionBusy ? 'Assigning...' : 'Dispatch Field Worker'}
                        </button>
                        {selected.status === 'verified' && (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => setShowRejectBox((v) => !v)}
                            className="px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50"
                          >
                            Reject Complaint
                          </button>
                        )}
                      </div>

                      {selected.status === 'verified' && showRejectBox && (
                        <div className="pt-3 border-t border-slate-200 space-y-3">
                          <label className="block text-xs font-medium text-red-800">
                            Rejection reason (visible to citizen)
                          </label>
                          <textarea
                            rows={2}
                            minLength={5}
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="Explain why this verified complaint is being rejected..."
                            className="w-full rounded-md border border-red-300 bg-white px-3 py-2 text-sm"
                          />
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={(ev) => handleReject(ev)}
                            className="px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800 disabled:opacity-60"
                          >
                            Confirm Rejection
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </form>
              )}

              {/* Map & Audit Timeline */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Status Timeline</h3>
                  <ComplaintTimeline timeline={selected.timeline} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Location on Map</h3>
                  <ComplaintsMap complaints={[selected]} heightClass="h-56" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default AdminComplaintsPage;
