import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Upload, X } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  StatusText,
  PriorityText,
  formatDateTime,
} from '../../components/common/StatusText';
import { SafeImage } from '../../components/common/SafeImage';
import { SlaBadge } from '../../components/common/SlaBadge';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { BeforeAfterComparison } from '../../components/complaints/BeforeAfterComparison';
import { ComplaintTimeline } from '../../components/complaints/ComplaintTimeline';
import { ComplaintsMap } from '../../components/maps/ComplaintsMap';
import complaintService from '../../services/complaintService';
import workerService from '../../services/workerService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { Complaint } from '../../types';

export function WorkerTaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [task, setTask] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Start task state
  const [startRemarks, setStartRemarks] = useState('');
  const [confirmStartOpen, setConfirmStartOpen] = useState(false);

  // Resolve task state
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const loadTask = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await complaintService.getComplaintById(id);
      setTask(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load assigned task.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  const handleStartWork = async () => {
    if (!task) return;
    setSubmitting(true);
    try {
      const updated = await workerService.startTask(task._id, startRemarks);
      setTask(updated);
      setConfirmStartOpen(false);
      showToast(`Task ${updated.complaintId} marked In Progress.`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to start task.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Only JPEG, PNG, or WebP images are supported.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Completion image must be 5 MB or smaller.', 'error');
      return;
    }
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview('');
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    if (resolutionNotes.trim().length < 10) {
      showToast('Please enter clear resolution notes (at least 10 characters).', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('resolutionNotes', resolutionNotes.trim());
      if (photoFile) {
        formData.append('resolutionImage', photoFile);
      }
      const updated = await workerService.resolveTask(task._id, formData);
      setTask(updated);
      clearPhoto();
      showToast(`Task ${updated.complaintId} marked Resolved.`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to resolve task.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title={task ? `Field Task ${task.complaintId}` : 'Task Details'}
      subtitle="On-site inspection details, location coordinates, and completion submission"
      actions={
        <Link
          to="/worker"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Tasks</span>
        </Link>
      }
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-500">
          Loading task record...
        </div>
      ) : error || !task ? (
        <div className="bg-white border border-red-200 rounded-lg p-6 text-sm text-red-800">
          {error || 'Task not found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            {/* Complaint Brief */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono font-semibold text-slate-600">{task.complaintId}</span>
                <div className="flex flex-wrap items-center gap-3">
                  <SlaBadge complaint={task} />
                  <span aria-hidden="true">·</span>
                  <PriorityText priority={task.priority} />
                  <span aria-hidden="true">·</span>
                  <StatusText status={task.status} />
                </div>
              </div>

              <h2 className="text-xl font-bold text-slate-900">{task.title}</h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {task.description}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-xs">
                <div>
                  <p className="text-slate-500">Category</p>
                  <p className="mt-0.5 font-medium text-slate-900">{task.category}</p>
                </div>
                <div>
                  <p className="text-slate-500">Reported By</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {task.reportedBy?.name || 'Citizen'}
                    {task.reportedBy?.phone ? ` · ${task.reportedBy.phone}` : ''}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-slate-500">Site Address</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {task.address || 'Use pinned map coordinates'}
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <p className="text-xs font-medium text-slate-500 mb-2">Citizen Reported Photo</p>
                <SafeImage
                  src={task.image}
                  alt={task.title}
                  className="w-full h-60 object-cover rounded-md"
                />
              </div>
            </div>

            {/* Action Panel: Start Work */}
            {task.status === 'assigned' && (
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <h3 className="text-base font-semibold text-slate-900">Start Assigned Repair</h3>
                <p className="text-sm text-slate-600">
                  Update the complaint status to In Progress once your crew arrives at the location.
                </p>
                <div>
                  <label htmlFor="start-remarks" className="block text-xs font-medium text-slate-700">
                    Initial site remarks (optional)
                  </label>
                  <input
                    id="start-remarks"
                    type="text"
                    value={startRemarks}
                    onChange={(e) => setStartRemarks(e.target.value)}
                    placeholder="Arrived on site with repair crew and barricades"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmStartOpen(true)}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560]"
                >
                  Start Field Work
                </button>
              </div>
            )}

            {/* Action Panel: Resolve Task */}
            {task.status === 'in_progress' && (
              <form
                onSubmit={handleResolveSubmit}
                className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
              >
                <h3 className="text-base font-semibold text-slate-900">
                  Submit Resolution Proof &amp; Close Task
                </h3>
                <p className="text-sm text-slate-600">
                  Upload a completion photograph and describe the repair performed. This evidence will be visible to the citizen and municipal administrators.
                </p>

                <div>
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Completion Photograph (JPEG, PNG, WebP · max 5 MB)
                  </span>
                  {!photoPreview ? (
                    <label
                      htmlFor="res-photo"
                      className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-7 cursor-pointer hover:bg-slate-100"
                    >
                      <Upload className="h-5 w-5 text-slate-400" />
                      <span className="mt-1.5 text-sm font-medium text-slate-700">
                        Upload after-repair photograph
                      </span>
                      <input
                        id="res-photo"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </label>
                  ) : (
                    <div className="relative rounded-lg overflow-hidden border border-slate-200">
                      <img
                        src={photoPreview}
                        alt="Completion preview"
                        className="w-full h-52 object-cover"
                      />
                      <button
                        type="button"
                        onClick={clearPhoto}
                        aria-label="Remove completion photo"
                        className="absolute top-2.5 right-2.5 p-1.5 rounded bg-slate-900/75 text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="res-notes" className="block text-xs font-medium text-slate-700">
                    Resolution Notes (required)
                  </label>
                  <textarea
                    id="res-notes"
                    required
                    minLength={10}
                    rows={4}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Detail materials replaced, repairs completed, and site safety checks..."
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2544] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#15803D] rounded-md hover:bg-[#166534] disabled:opacity-60"
                >
                  {submitting ? 'Submitting Resolution...' : 'Mark Task as Resolved'}
                </button>
              </form>
            )}

            {/* Resolved Summary */}
            {task.status === 'resolved' && (
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-[#15803D]">
                    Task Completed · Before &amp; After Proof
                  </h3>
                  <span className="text-xs font-mono text-slate-500">
                    {formatDateTime(task.resolvedAt)}
                  </span>
                </div>
                <BeforeAfterComparison
                  beforeImage={task.image}
                  afterImage={task.resolutionImage}
                  status={task.status}
                  title={task.title}
                />
                <p className="text-sm text-slate-700 leading-relaxed">{task.resolutionNotes}</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-1">Site Location Map</h3>
              <p className="text-xs font-mono text-slate-500 mb-3">
                Lat {task.location.coordinates[1].toFixed(5)} · Lng{' '}
                {task.location.coordinates[0].toFixed(5)}
              </p>
              <ComplaintsMap complaints={[task]} heightClass="h-64" />
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-4">Audit Timeline</h3>
              <ComplaintTimeline timeline={task.timeline} />
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmStartOpen}
        title="Begin Field Work?"
        description="This will update the complaint status to In Progress and record your start time on the citizen tracking timeline."
        confirmLabel="Confirm Start"
        loading={submitting}
        onConfirm={handleStartWork}
        onCancel={() => setConfirmStartOpen(false)}
      />
    </DashboardLayout>
  );
}

export default WorkerTaskDetailPage;
