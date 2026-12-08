import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusText, formatDateTime } from '../../components/common/StatusText';
import { SafeImage } from '../../components/common/SafeImage';
import { EmptyState } from '../../components/common/EmptyState';
import workerService from '../../services/workerService';
import { extractErrorMessage } from '../../services/api';
import type { Complaint } from '../../types';

export function WorkerHistoryPage() {
  const [resolvedTasks, setResolvedTasks] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    workerService
      .getTasks({ status: 'resolved', page: 1, limit: 50 })
      .then((res) => {
        if (active) setResolvedTasks(res.items);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load completed task history.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <DashboardLayout
      title="Completed Work History"
      subtitle="Archive of civic complaints you have repaired and closed"
    >
      {error && (
        <div className="mb-6 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 h-48 animate-pulse" />
      ) : resolvedTasks.length === 0 ? (
        <EmptyState
          title="No completed tasks yet"
          description="Once you upload resolution proof and mark an assigned task resolved, it will appear in your work archive."
          action={
            <Link
              to="/worker"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560]"
            >
              View Active Tasks
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {resolvedTasks.map((task) => (
            <div
              key={task._id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col md:flex-row gap-5"
            >
              <div className="w-full md:w-52 shrink-0">
                <SafeImage
                  src={task.resolutionImage || task.image}
                  alt={task.title}
                  className="w-full h-36 object-cover rounded-md"
                />
              </div>
              <div className="flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-600">{task.complaintId}</span>
                    <StatusText status={task.status} />
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-900">{task.title}</h3>
                  <p className="mt-1 text-sm text-slate-600 line-clamp-2">{task.resolutionNotes}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">
                    Resolved {formatDateTime(task.resolvedAt || task.updatedAt)}
                  </span>
                  <Link
                    to={`/worker/tasks/${task._id}`}
                    className="font-semibold text-[#0F2544] hover:underline"
                  >
                    Inspect Record
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export default WorkerHistoryPage;
