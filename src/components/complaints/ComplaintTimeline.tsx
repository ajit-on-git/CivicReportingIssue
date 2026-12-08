import type { TimelineEntry } from '../../types';
import { STATUS_META, formatDateTime } from '../common/StatusText';

export function ComplaintTimeline({ timeline = [] }: { timeline?: TimelineEntry[] }) {
  if (!timeline.length) {
    return <p className="text-sm text-slate-500">No status history recorded yet.</p>;
  }

  return (
    <ol className="relative border-l border-slate-200 ml-2 space-y-5">
      {timeline.map((entry, idx) => {
        const meta = STATUS_META[entry.newStatus] || STATUS_META.pending;
        return (
          <li key={`${entry.timestamp}-${idx}`} className="pl-5 relative">
            <span
              aria-hidden="true"
              className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white"
              style={{ backgroundColor: meta.markerColor }}
            />
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className={`text-sm font-semibold ${meta.textClass}`}>
                {meta.label}
                {entry.previousStatus && (
                  <span className="text-xs font-normal text-slate-500 ml-2">
                    from {STATUS_META[entry.previousStatus]?.label || entry.previousStatus}
                  </span>
                )}
              </p>
              <time className="text-xs font-mono tabular-nums text-slate-500">
                {formatDateTime(entry.timestamp)}
              </time>
            </div>
            {entry.remarks && (
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">{entry.remarks}</p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              Updated by {entry.updatedByName} ({entry.updatedByRole})
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export default ComplaintTimeline;
