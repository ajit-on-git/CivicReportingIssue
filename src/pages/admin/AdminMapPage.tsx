import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crosshair, RotateCcw } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ComplaintsMap } from '../../components/maps/ComplaintsMap';
import { StatusText, formatShortDate } from '../../components/common/StatusText';
import complaintService from '../../services/complaintService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ISSUE_CATEGORIES, type Complaint } from '../../types';

export function AdminMapPage() {
  const { showToast } = useToast();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [nearbyCenter, setNearbyCenter] = useState<[number, number] | undefined>(undefined);
  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Complaint | null>(null);

  const loadAllForMap = useCallback(async () => {
    setLoading(true);
    try {
      const res = await complaintService.getAllComplaints({
        status: statusFilter,
        category: categoryFilter,
        page: 1,
        limit: 100,
      });
      setComplaints(res.items);
      setNearbyCenter(undefined);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load map complaints.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, showToast]);

  useEffect(() => {
    loadAllForMap();
  }, [loadAllForMap]);

  const runNearbySearch = async (lat: number, lng: number) => {
    setLoading(true);
    try {
      const items = await complaintService.getNearbyComplaints({
        lat,
        lng,
        radius: radiusKm * 1000,
        status: statusFilter,
        category: categoryFilter,
      });
      setComplaints(items);
      setNearbyCenter([lat, lng]);
      showToast(`Found ${items.length} complaint(s) within ${radiusKm} km.`, 'info');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Nearby geospatial query failed.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      runNearbySearch(18.5284, 73.8478);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => runNearbySearch(pos.coords.latitude, pos.coords.longitude),
      () => {
        showToast('GPS unavailable; searching around city center coordinates.', 'info');
        runNearbySearch(18.5284, 73.8478);
      }
    );
  };

  return (
    <DashboardLayout
      title="GIS Civic Issue Map"
      subtitle="Geospatial visualization and radius-based nearby complaint search"
    >
      <div className="bg-white border border-slate-200 rounded-lg p-4 mb-6 flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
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
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-700"
        >
          <option value="all">All Categories</option>
          {ISSUE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2 ml-auto">
          <label htmlFor="radius-select" className="text-xs font-medium text-slate-600">
            Nearby Radius:
          </label>
          <select
            id="radius-select"
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-700 font-mono"
          >
            <option value={2}>2 km</option>
            <option value={5}>5 km</option>
            <option value={10}>10 km</option>
            <option value={25}>25 km</option>
          </select>

          <button
            type="button"
            onClick={handleUseMyLocation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] whitespace-nowrap"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>Search Nearby</span>
          </button>

          {nearbyCenter && (
            <button
              type="button"
              onClick={loadAllForMap}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        {loading ? (
          <div className="h-[520px] bg-slate-50 rounded animate-pulse" />
        ) : (
          <ComplaintsMap
            complaints={complaints}
            heightClass="h-[520px]"
            center={nearbyCenter}
            searchRadiusMeters={nearbyCenter ? radiusKm * 1000 : undefined}
            onSelectComplaint={setSelected}
          />
        )}
      </div>

      {selected && (
        <div className="mt-6 bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-700">{selected.complaintId}</span>
              <span aria-hidden="true">·</span>
              <StatusText status={selected.status} />
              <span aria-hidden="true">·</span>
              <span>{formatShortDate(selected.createdAt)}</span>
            </div>
            <h3 className="mt-1 text-base font-semibold text-slate-900">{selected.title}</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {selected.category} · {selected.address || 'Coordinates pinned'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={`/admin/complaints?inspect=${encodeURIComponent(selected._id)}`}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] whitespace-nowrap"
            >
              Open in Queue
            </Link>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default AdminMapPage;
