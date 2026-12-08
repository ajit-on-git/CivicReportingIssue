import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Crosshair, MapPin } from 'lucide-react';

const pickerPinIcon = L.divIcon({
  className: 'civic-picker-pin',
  html: `<div style="width:26px;height:26px;border-radius:9999px;background:#0F2544;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(15,37,68,0.45);"></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    map.setView([lat, lng], Math.max(map.getZoom(), 14), { animate: true });
  }, [lat, lng, map]);
  return null;
}

function ClickHandler({ onSelect }: { onSelect: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onSelect(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

interface LocationPickerMapProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}

export function LocationPickerMap({ latitude, longitude, onChange }: LocationPickerMapProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const handleCaptureGps = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is unavailable. Click directly on the map to pin the location.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6)));
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission denied. Click anywhere on the map to set the issue coordinates manually.');
        } else {
          setGeoError('Unable to determine GPS position right now. Please click on the map to place the marker.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <MapPin className="h-4 w-4 text-[#0F2544]" />
          <span>Click anywhere on the map or drag the pin to adjust exact coordinates.</span>
        </div>
        <button
          type="button"
          onClick={handleCaptureGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2544] bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap disabled:opacity-60"
        >
          <Crosshair className="h-3.5 w-3.5" />
          {locating ? 'Capturing GPS...' : 'Use Current GPS'}
        </button>
      </div>

      {geoError && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
          {geoError}
        </p>
      )}

      <div className="h-72 w-full rounded-lg overflow-hidden border border-slate-200">
        <MapContainer
          center={[latitude, longitude]}
          zoom={14}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap lat={latitude} lng={longitude} />
          <ClickHandler onSelect={onChange} />
          <Marker
            position={[latitude, longitude]}
            icon={pickerPinIcon}
            draggable={true}
            eventHandlers={{
              dragend: (event) => {
                const pos = event.target.getLatLng();
                onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
              },
            }}
          />
        </MapContainer>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-md bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between">
          <span className="text-slate-500">Latitude</span>
          <span className="font-mono tabular-nums font-medium text-slate-900">{latitude.toFixed(6)}</span>
        </div>
        <div className="rounded-md bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between">
          <span className="text-slate-500">Longitude</span>
          <span className="font-mono tabular-nums font-medium text-slate-900">{longitude.toFixed(6)}</span>
        </div>
      </div>
    </div>
  );
}

export default LocationPickerMap;
