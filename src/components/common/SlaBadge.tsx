import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { Complaint } from '../../types';

const FALLBACK_SLA_HOURS: Record<string, number> = {
  critical: 24,
  high: 48,
  medium: 72,
  low: 120,
};

function formatDurationShort(ms: number): string {
  const absMs = Math.abs(ms);
  const totalMinutes = Math.floor(absMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

interface SlaBadgeProps {
  complaint: Pick<
    Complaint,
    'status' | 'priority' | 'createdAt' | 'resolvedAt' | 'slaDueAt' | 'slaBreached' | 'escalated'
  >;
  compact?: boolean;
}

export function SlaBadge({ complaint, compact = false }: SlaBadgeProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (complaint.status === 'resolved' || complaint.status === 'rejected') return;
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [complaint.status]);

  if (complaint.status === 'rejected') {
    return <span className="text-xs text-slate-400">Closed</span>;
  }

  const slaHours = FALLBACK_SLA_HOURS[complaint.priority] || 72;
  const dueMs = complaint.slaDueAt
    ? new Date(complaint.slaDueAt).getTime()
    : new Date(complaint.createdAt).getTime() + slaHours * 3600 * 1000;

  if (complaint.status === 'resolved') {
    const resolvedMs = complaint.resolvedAt ? new Date(complaint.resolvedAt).getTime() : dueMs;
    const breached = Boolean(complaint.slaBreached || resolvedMs > dueMs);
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
          breached ? 'text-amber-700' : 'text-[#15803D]'
        }`}
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>{breached ? 'Resolved (SLA Missed)' : 'Resolved on SLA'}</span>
      </span>
    );
  }

  const remainingMs = dueMs - nowMs;
  const isOverdue = remainingMs < 0;
  const isUrgent = !isOverdue && remainingMs <= 12 * 3600 * 1000;

  if (isOverdue) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>
          Overdue {formatDurationShort(remainingMs)}
          {!compact && complaint.escalated ? ' · Escalated' : ''}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap font-mono tabular-nums ${
        isUrgent ? 'text-amber-700 font-semibold' : 'text-slate-600'
      }`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span>Due in {formatDurationShort(remainingMs)}</span>
    </span>
  );
}

export default SlaBadge;
