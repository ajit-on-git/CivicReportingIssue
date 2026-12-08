import type { ComplaintPriority, ComplaintStatus } from '../../types';

export const STATUS_META: Record<
  ComplaintStatus,
  { label: string; textClass: string; markerColor: string }
> = {
  pending: {
    label: 'Pending Review',
    textClass: 'text-amber-800',
    markerColor: '#D97706',
  },
  verified: {
    label: 'Verified',
    textClass: 'text-sky-800',
    markerColor: '#0284C7',
  },
  assigned: {
    label: 'Assigned',
    textClass: 'text-indigo-800',
    markerColor: '#4338CA',
  },
  in_progress: {
    label: 'In Progress',
    textClass: 'text-[#0F2544]',
    markerColor: '#0F2544',
  },
  resolved: {
    label: 'Resolved',
    textClass: 'text-emerald-800',
    markerColor: '#15803D',
  },
  rejected: {
    label: 'Rejected',
    textClass: 'text-red-700',
    markerColor: '#B91C1C',
  },
};

export const PRIORITY_META: Record<
  ComplaintPriority,
  { label: string; textClass: string }
> = {
  low: { label: 'Low', textClass: 'text-slate-600' },
  medium: { label: 'Medium', textClass: 'text-slate-800' },
  high: { label: 'High', textClass: 'text-amber-800' },
  critical: { label: 'Critical', textClass: 'text-red-700' },
};

export function StatusText({ status }: { status: ComplaintStatus }) {
  const meta = STATUS_META[status] || STATUS_META.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${meta.textClass}`}>
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: meta.markerColor }}
      />
      {meta.label}
    </span>
  );
}

export function PriorityText({ priority }: { priority: ComplaintPriority }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.medium;
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${meta.textClass}`}>
      {meta.label}
    </span>
  );
}

export function formatDateTime(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
