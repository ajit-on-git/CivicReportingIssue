import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ThumbsUp, Upload, X } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { LocationPickerMap } from '../../components/maps/LocationPickerMap';
import { StatusText } from '../../components/common/StatusText';
import complaintService from '../../services/complaintService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ISSUE_CATEGORIES, type Complaint } from '../../types';

export function ReportIssuePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(ISSUE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number>(18.5284);
  const [longitude, setLongitude] = useState<number>(73.8478);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Nearby duplicate detection (within 200m, same category, open issues)
  const [nearbyMatches, setNearbyMatches] = useState<Complaint[]>([]);
  const [checkingNearby, setCheckingNearby] = useState(false);
  const [upvotingId, setUpvotingId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setCheckingNearby(true);
      try {
        const matches = await complaintService.getNearbyComplaints({
          lng: longitude,
          lat: latitude,
          radius: 200,
          category,
          openOnly: true,
        });
        if (active) setNearbyMatches(matches.slice(0, 4));
      } catch {
        if (active) setNearbyMatches([]);
      } finally {
        if (active) setCheckingNearby(false);
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [latitude, longitude, category]);

  const handleUpvoteNearby = async (item: Complaint) => {
    setUpvotingId(item._id);
    try {
      const res = await complaintService.toggleUpvote(item._id);
      setNearbyMatches((prev) =>
        prev.map((c) =>
          c._id === item._id
            ? { ...c, upvoteCount: res.upvoteCount, hasUpvoted: res.upvoted }
            : c
        )
      );
      showToast(
        res.upvoted
          ? `Endorsed ${item.complaintId} ("Me Too"). Admins see higher-upvoted issues first!`
          : `Removed your endorsement from ${item.complaintId}.`,
        res.upvoted ? 'success' : 'info'
      );
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not record upvote.'), 'error');
    } finally {
      setUpvotingId(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Only JPEG, PNG, or WebP images are accepted.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }

    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (title.trim().length < 5) {
      setError('Please enter a clear issue title (at least 5 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please describe the problem in at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('category', category);
      formData.append('description', description.trim());
      formData.append('address', address.trim());
      formData.append('longitude', String(longitude));
      formData.append('latitude', String(latitude));
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const created = await complaintService.submitComplaint(formData);
      showToast(`Complaint ${created.complaintId} submitted successfully.`, 'success');
      navigate(`/citizen/complaints/${created._id}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not submit your complaint. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Report a Civic Issue"
      subtitle="Submit photographic evidence and exact GPS coordinates for municipal triage"
    >
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="issue-title" className="block text-sm font-medium text-slate-700">
              Issue title
            </label>
            <input
              id="issue-title"
              type="text"
              required
              minLength={5}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Broken storm drain cover near Central Market Gate 2"
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="issue-category" className="block text-sm font-medium text-slate-700">
              Issue category
            </label>
            <select
              id="issue-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:border-[#0F2544] focus:outline-none"
            >
              {ISSUE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="issue-description" className="block text-sm font-medium text-slate-700">
              Detailed description
            </label>
            <textarea
              id="issue-description"
              required
              rows={4}
              minLength={10}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe severity, duration, and any safety hazards for commuters or pedestrians..."
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="issue-address" className="block text-sm font-medium text-slate-700">
              Street address or nearest landmark
            </label>
            <input
              id="issue-address"
              type="text"
              maxLength={300}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g., Opposite Shivaji Nagar Bus Depot, Ward 14"
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
            />
          </div>

          {/* Photo upload */}
          <div>
            <span className="block text-sm font-medium text-slate-700">
              Issue photograph (JPEG, PNG, or WebP · max 5 MB)
            </span>

            {!imagePreview ? (
              <label
                htmlFor="issue-photo"
                className="mt-1.5 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-8 cursor-pointer hover:bg-slate-100 transition-colors"
              >
                <Upload className="h-6 w-6 text-slate-400" />
                <span className="mt-2 text-sm font-medium text-slate-700">
                  Click to upload a field photograph
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  Clear daylight photos speed up municipal verification
                </span>
                <input
                  id="issue-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            ) : (
              <div className="mt-2 relative rounded-lg overflow-hidden border border-slate-200">
                <img
                  src={imagePreview}
                  alt="Selected complaint preview"
                  className="w-full h-56 object-cover"
                />
                <button
                  type="button"
                  onClick={clearImage}
                  aria-label="Remove selected image"
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-md bg-slate-900/75 text-white hover:bg-slate-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-3">Pin Exact Location</h2>
            <LocationPickerMap
              latitude={latitude}
              longitude={longitude}
              onChange={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
            />

            {/* Duplicate / Nearby Complaint Detection Banner */}
            {checkingNearby ? (
              <p className="mt-3 text-xs text-slate-500">
                Checking for existing open "{category}" issues within 200 meters...
              </p>
            ) : nearbyMatches.length > 0 ? (
              <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-bold text-amber-900">
                      Possible Duplicate Detected Within 200m
                    </h3>
                    <p className="mt-0.5 text-xs text-amber-800 leading-relaxed">
                      {nearbyMatches.length} open "{category}" complaint
                      {nearbyMatches.length > 1 ? 's already exist' : ' already exists'} near your
                      pin. Upvote an existing report to boost its priority instead of submitting a
                      duplicate.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {nearbyMatches.map((item) => (
                    <div
                      key={item._id}
                      className="rounded-md bg-white border border-amber-200 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="font-mono font-semibold text-slate-700">
                            {item.complaintId}
                          </span>
                          <StatusText status={item.status} />
                          {typeof item.distanceMeters === 'number' && (
                            <span className="font-mono text-amber-800">
                              {item.distanceMeters}m away
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs font-semibold text-slate-900 line-clamp-2">
                          {item.title}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={upvotingId === item._id}
                        onClick={() => handleUpvoteNearby(item)}
                        className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
                          item.hasUpvoted
                            ? 'bg-[#15803D] text-white border-[#15803D]'
                            : 'bg-slate-50 text-[#0F2544] border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        <span>
                          {item.hasUpvoted ? 'Endorsed' : 'Me Too'} ({item.upvoteCount ?? 0})
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                No duplicate open "{category}" complaints detected within 200 meters of this pin.
              </p>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <p className="text-xs text-slate-600 leading-relaxed">
              Upon submission, you will receive a unique tracking ID, an official downloadable PDF receipt, and automatic status alerts.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] transition-colors disabled:opacity-60"
            >
              {submitting
                ? 'Submitting Complaint...'
                : nearbyMatches.length > 0
                ? 'Submit as New Distinct Complaint'
                : 'Submit Civic Complaint'}
            </button>
          </div>
        </div>
      </form>
    </DashboardLayout>
  );
}

export default ReportIssuePage;
