import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusText, PriorityText, formatShortDate } from '../../components/common/StatusText';
import { SlaBadge } from '../../components/common/SlaBadge';
import { SafeImage } from '../../components/common/SafeImage';
import { EmptyState } from '../../components/common/EmptyState';
import { ComplaintsMap } from '../../components/maps/ComplaintsMap';
import workerService from '../../services/workerService';
import { extractErrorMessage } from '../../services/api';
import type { Complaint } from '../../types';

export function WorkerDashboard() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Complaint[]>([]);
  const [summary, setSummary] = useState({ total: 0, assigned: 0, in_progress: 0, resolved: 0 });
  const [statusTab, setStatusTab] = useState<'active' | 'assigned' | 'in_progress'>('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await workerService.getTasks({
        status: statusTab === 'active' ? undefined : statusTab,
        page: 1,
        limit: 50,
      });
      const filtered =
        statusTab === 'active'
          ? res.items.filter((t) => ['assigned', 'in_progress'].includes(t.status))
          : res.items;
      setTasks(filtered);
      setSummary(res.summary);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load assigned tasks.'));
    } finally {
      setLoading(false);
    }
  }, [statusTab]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  return (
    <DashboardLayout
      title="Field Worker Operations"
      subtitle="Inspect assigned municipal repair tasks, navigate to sites, and upload completion proof"
    >
      {error && (
        <div className="mb-6 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Assigned Queue</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-indigo-800">
            {loading ? '—' : summary.assigned}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">In Progress</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0F2544]">
            {loading ? '—' : summary.in_progress}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Completed Repairs</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#15803D]">
            {loading ? '—' : summary.resolved}
          </p>
        </div>
      </div>

      {/* Filter Segmented Control */}
      <div className="flex items-center justify-between gap-4 mb-5">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { key: 'active', label: 'All Active' },
              { key: 'assigned', label: 'Assigned' },
              { key: 'in_progress', label: 'In Progress' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusTab(tab.key)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                statusTab === tab.key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Link
          to="/worker/history"
          className="text-xs font-semibold text-[#0F2544] hover:underline whitespace-nowrap"
        >
          View Completed History
        </Link>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 h-48 animate-pulse" />
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No active field tasks"
          description="You currently have no pending or in-progress complaints assigned to you. New dispatches from municipal administration will appear here."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {tasks.map((task) => (
              <Link
                key={task._id}
                to={`/worker/tasks/${task._id}`}
                className="group bg-white border border-slate-200 rounded-lg overflow-hidden hover:border-slate-300 transition-colors flex flex-col"
              >
                <SafeImage
                  src={task.image}
                  alt={task.title}
                  className="w-full h-44 object-cover"
                  fallbackLabel={task.category}
                />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-600">
                        {task.complaintId}
                      </span>
                      <StatusText status={task.status} />
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-slate-900 group-hover:text-[#0F2544] line-clamp-2">
                      {task.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {task.category} · <PriorityText priority={task.priority} /> Priority
                    </p>
                    {task.address && (
                      <p className="mt-2 text-xs text-slate-600 line-clamp-1">{task.address}</p>
                    )}
                    <div className="mt-2.5">
                      <SlaBadge complaint={task} compact />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F2544]">
                      {task.status === 'assigned' ? 'Open & Start Work' : 'Upload Resolution'}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {formatShortDate(task.createdAt)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-1">Assigned Task Locations</h2>
            <p className="text-xs text-slate-500 mb-4">
              Click any pin to view complaint details and open the task console.
            </p>
            <ComplaintsMap
              complaints={tasks}
              heightClass="h-[360px]"
              onSelectComplaint={(c) => navigate(`/worker/tasks/${c._id}`)}
            />
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}

export default WorkerDashboard;
