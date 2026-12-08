import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { Complaint, ComplaintStatus } from '../../types';
import { STATUS_META, formatShortDate } from '../common/StatusText';
import { SafeImage } from '../common/SafeImage';

function createStatusMarkerIcon(status: ComplaintStatus) {
  const color = STATUS_META[status]?.markerColor || '#0F2544';
  return L.divIcon({
    className: 'civic-status-marker',
    html: `<div style="width:20px;height:20px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.38);"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -10],
  });
}

function FitMapToComplaints({
  complaints,
  center,
}: {
  complaints: Complaint[];
  center?: [number, number];
}) {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (center) {
      map.setView(center, 13, { animate: true });
      return;
    }
    const validPoints = complaints
      .filter((c) => Array.isArray(c.location?.coordinates) && c.location.coordinates.length === 2)
      .map((c) => [c.location.coordinates[1], c.location.coordinates[0]] as [number, number]);

    if (validPoints.length === 1) {
      map.setView(validPoints[0], 15);
    } else if (validPoints.length > 1) {
      const bounds = L.latLngBounds(validPoints);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [complaints, center, map]);

  return null;
}

interface ComplaintsMapProps {
  complaints: Complaint[];
  heightClass?: string;
  center?: [number, number];
  searchRadiusMeters?: number;
  onSelectComplaint?: (complaint: Complaint) => void;
}

export function ComplaintsMap({
  complaints,
  heightClass = 'h-[420px]',
  center,
  searchRadiusMeters,
  onSelectComplaint,
}: ComplaintsMapProps) {
  const defaultCenter: [number, number] = center || [18.5284, 73.8478];

  return (
    <div className="space-y-3">
      <div className={`${heightClass} w-full rounded-lg overflow-hidden border border-slate-200`}>
        <MapContainer
          center={defaultCenter}
          zoom={12}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitMapToComplaints complaints={complaints} center={center} />

          {center && searchRadiusMeters && (
            <Circle
              center={center}
              radius={searchRadiusMeters}
              pathOptions={{ color: '#0F2544', fillColor: '#0F2544', fillOpacity: 0.08, weight: 1.5 }}
            />
          )}

          {complaints.map((c) => {
            const coords = c.location?.coordinates;
            if (!coords || coords.length !== 2) return null;
            // GeoJSON is [lng, lat]; Leaflet expects [lat, lng]
            const position: [number, number] = [coords[1], coords[0]];
            const statusInfo = STATUS_META[c.status] || STATUS_META.pending;

            return (
              <Marker
                key={c._id}
                position={position}
                icon={createStatusMarkerIcon(c.status)}
              >
                <Popup maxWidth={270}>
                  <div className="w-[235px] space-y-2">
                    {c.image && (
                      <SafeImage
                        src={c.image}
                        alt={c.title}
                        className="w-full h-28 object-cover rounded"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-slate-700">{c.complaintId}</span>
                      <span className={`font-semibold ${statusInfo.textClass}`}>
                        {statusInfo.label}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 leading-snug">{c.title}</p>
                    <p className="text-xs text-slate-600">
                      {c.category} · {formatShortDate(c.createdAt)}
                    </p>
                    {c.address && <p className="text-xs text-slate-500">{c.address}</p>}
                    {typeof c.distanceMeters === 'number' && (
                      <p className="text-xs font-mono text-slate-600">
                        {(c.distanceMeters / 1000).toFixed(2)} km away
                      </p>
                    )}
                    {onSelectComplaint && (
                      <button
                        type="button"
                        onClick={() => onSelectComplaint(c)}
                        className="w-full mt-1 px-3 py-1.5 text-xs font-medium text-white bg-[#0F2544] rounded hover:bg-[#173560] transition-colors"
                      >
                        Inspect Complaint
                      </button>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* Status Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
        {(Object.keys(STATUS_META) as ComplaintStatus[]).map((statusKey) => (
          <span key={statusKey} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: STATUS_META[statusKey].markerColor }}
            />
            {STATUS_META[statusKey].label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default ComplaintsMap;
