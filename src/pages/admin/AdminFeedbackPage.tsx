import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDateTime } from '../../components/common/StatusText';
import adminService from '../../services/adminService';
import { extractErrorMessage } from '../../services/api';
import type { FeedbackRecord } from '../../types';

export function AdminFeedbackPage() {
  const [feedbacks, setFeedbacks] = useState<FeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminService
      .getAllFeedback()
      .then((res) => {
        if (active) setFeedbacks(res);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load citizen feedback.'));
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
      title="Citizen Feedback & Ratings"
      subtitle="Post-resolution satisfaction ratings submitted by citizens"
    >
      {error && (
        <div className="mb-6 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 h-48 animate-pulse" />
      ) : feedbacks.length === 0 ? (
        <EmptyState
          title="No citizen feedback submitted yet"
          description="Once complaints are marked resolved, citizens can submit 1–5 star ratings and review comments."
        />
      ) : (
        <div className="space-y-4">
          {feedbacks.map((fb) => {
            const comp = typeof fb.complaint === 'object' ? fb.complaint : null;
            const citizen = typeof fb.citizen === 'object' ? fb.citizen : null;

            return (
              <div key={fb._id} className="bg-white border border-slate-200 rounded-lg p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-4 w-4 ${s <= fb.rating ? 'fill-amber-500' : 'text-slate-300'}`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-700">
                      {fb.rating} / 5
                    </span>
                    {comp && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono text-xs font-semibold text-slate-600">
                          {comp.complaintId}
                        </span>
                      </>
                    )}
                  </div>
                  <time className="text-xs font-mono tabular-nums text-slate-500">
                    {formatDateTime(fb.createdAt)}
                  </time>
                </div>

                {comp && (
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{comp.title}</h3>
                )}

                <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                  {fb.comment || 'No written comment provided.'}
                </p>

                <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500">
                  Citizen: {citizen?.name || 'Verified Resident'}
                  {comp?.department?.name ? ` · Department: ${comp.department.name}` : ''}
                  {comp?.assignedWorker?.name ? ` · Worker: ${comp.assignedWorker.name}` : ''}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}

export default AdminFeedbackPage;
