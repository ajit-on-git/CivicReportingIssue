import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Star, ThumbsUp } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  StatusText,
  PriorityText,
  formatDateTime,
} from '../../components/common/StatusText';
import { SlaBadge } from '../../components/common/SlaBadge';
import { BeforeAfterComparison } from '../../components/complaints/BeforeAfterComparison';
import { ComplaintTimeline } from '../../components/complaints/ComplaintTimeline';
import { ComplaintsMap } from '../../components/maps/ComplaintsMap';
import complaintService from '../../services/complaintService';
import feedbackService from '../../services/feedbackService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { downloadComplaintReceiptPdf } from '../../utils/reportExport';
import type { Complaint } from '../../types';

export function ComplaintTrackPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Feedback form
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const loadComplaint = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await complaintService.getComplaintById(id);
      setComplaint(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load complaint details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadComplaint();
  }, [loadComplaint]);

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaint) return;
    setSubmittingFeedback(true);
    try {
      await feedbackService.submitFeedback({
        complaintId: complaint._id,
        rating,
        comment,
      });
      showToast('Thank you for rating the resolution.', 'success');
      await loadComplaint();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not submit feedback.'), 'error');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  return (
    <DashboardLayout
      title={complaint ? `Complaint ${complaint.complaintId}` : 'Complaint Tracking'}
      subtitle="Full status history, department assignment, and resolution verification"
      actions={
        <div className="flex items-center gap-2">
          {complaint && (
            <button
              type="button"
              onClick={() => {
                downloadComplaintReceiptPdf(complaint);
                showToast(`Downloaded receipt for ${complaint.complaintId}.`, 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Receipt PDF</span>
            </button>
          )}
          <Link
            to="/citizen/complaints"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to List</span>
          </Link>
        </div>
      }
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-sm text-slate-500">
          Loading complaint record...
        </div>
      ) : error || !complaint ? (
        <div className="bg-white border border-red-200 rounded-lg p-6 text-sm text-red-800">
          {error || 'Complaint not found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Primary Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-700">
                  {complaint.complaintId}
                </span>
                <div className="flex items-center gap-3">
                  <PriorityText priority={complaint.priority} />
                  <span aria-hidden="true">·</span>
                  <StatusText status={complaint.status} />
                </div>
              </div>

              <h2 className="mt-2.5 text-xl font-bold text-slate-900">{complaint.title}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {complaint.category} · Reported {formatDateTime(complaint.createdAt)}
              </p>

              <p className="mt-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {complaint.description}
              </p>

              {complaint.rejectionReason && (
                <div className="mt-4 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
                  <strong className="font-semibold">Rejection reason:</strong>{' '}
                  {complaint.rejectionReason}
                </div>
              )}

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-slate-200 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Assigned Department</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {complaint.department?.name || 'Pending verification'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Assigned Field Worker</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {complaint.assignedWorker?.name || 'Not yet dispatched'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">SLA Resolution Target</p>
                  <div className="mt-1">
                    <SlaBadge complaint={complaint} />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Community Support ("Me Too")</p>
                  <p className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-slate-900">
                    <ThumbsUp className="h-3.5 w-3.5 text-[#0F2544]" />
                    <span className="font-mono tabular-nums">{complaint.upvoteCount ?? 0}</span>
                    <span className="text-xs text-slate-500 font-normal">endorsements</span>
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-slate-500">Reported Address / Landmark</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {complaint.address || 'Pinned via GPS coordinates'}
                  </p>
                </div>
              </div>
            </div>

            {/* Photos Comparison */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <h3 className="text-base font-semibold text-slate-900">
                Before &amp; After Photographic Verification
              </h3>
              <BeforeAfterComparison
                beforeImage={complaint.image}
                afterImage={complaint.resolutionImage}
                status={complaint.status}
                title={complaint.title}
              />

              {complaint.resolutionNotes && (
                <div className="pt-4 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-500">Field Resolution Notes</p>
                  <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                    {complaint.resolutionNotes}
                  </p>
                </div>
              )}
            </div>

            {/* Citizen Feedback Section */}
            {complaint.status === 'resolved' && (
              <div className="bg-white border border-slate-200 rounded-lg p-6">
                <h3 className="text-base font-semibold text-slate-900">Citizen Resolution Feedback</h3>
                {complaint.feedback ? (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-1 text-amber-500">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${
                            star <= complaint.feedback!.rating ? 'fill-amber-500' : 'text-slate-300'
                          }`}
                        />
                      ))}
                      <span className="ml-2 text-xs font-mono font-semibold text-slate-700">
                        {complaint.feedback.rating} / 5
                      </span>
                    </div>
                    {complaint.feedback.comment && (
                      <p className="text-sm text-slate-700">{complaint.feedback.comment}</p>
                    )}
                    <p className="text-xs text-slate-500">
                      Submitted {formatDateTime(complaint.feedback.createdAt)}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-4">
                    <p className="text-sm text-slate-600">
                      Rate the quality and timeliness of this municipal resolution.
                    </p>
                    <div>
                      <span className="block text-xs font-medium text-slate-600 mb-2">Rating</span>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setRating(num)}
                            aria-label={`Rate ${num} out of 5`}
                            className="p-1.5 rounded border border-slate-200 hover:bg-slate-50"
                          >
                            <Star
                              className={`h-5 w-5 ${
                                num <= rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="text-xs font-mono text-slate-600 ml-1">{rating} / 5</span>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="fb-comment" className="block text-xs font-medium text-slate-600">
                        Additional comments (optional)
                      </label>
                      <textarea
                        id="fb-comment"
                        rows={3}
                        maxLength={1000}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Share whether the repair fully addressed the issue..."
                        className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingFeedback}
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#15803D] rounded-md hover:bg-[#166534] disabled:opacity-60"
                    >
                      {submittingFeedback ? 'Submitting...' : 'Submit Feedback'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Timeline & Map */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-4">Status Timeline</h3>
              <ComplaintTimeline timeline={complaint.timeline} />
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-1">Geo-Tagged Location</h3>
              <p className="text-xs font-mono text-slate-500 mb-3">
                Lat {complaint.location.coordinates[1].toFixed(5)} · Lng{' '}
                {complaint.location.coordinates[0].toFixed(5)}
              </p>
              <ComplaintsMap complaints={[complaint]} heightClass="h-64" />
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default ComplaintTrackPage;
