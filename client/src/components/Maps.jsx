import { useEffect } from 'react';
import L from 'leaflet';
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { KARACHI_CENTER, STATUS_LABELS } from '../constants.js';

function createPinIcon(color = '#15803D', size = 28) {
  return L.divIcon({
    className: 'saaf-pin-icon',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;background:${color};transform:rotate(-45deg);border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#ffffff;transform:rotate(45deg);"></div></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  });
}

function getPriorityColor(level) {
  if (level === 'Critical') return '#DC2626';
  if (level === 'High') return '#EA580C';
  if (level === 'Medium') return '#D97706';
  return '#15803D';
}

function RecenterMap({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center && center.length === 2 && !Number.isNaN(center[0]) && !Number.isNaN(center[1])) {
      map.setView(center, zoom || map.getZoom());
    }
  }, [center, zoom, map]);
  return null;
}

function ClickSelector({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) });
    },
  });
  return null;
}

export function LocationPickerMap({ value, onChange, height = 'h-72' }) {
  const center =
    value && typeof value.lat === 'number' && typeof value.lng === 'number'
      ? [value.lat, value.lng]
      : KARACHI_CENTER;

  return (
    <div className={`w-full ${height} rounded-xl overflow-hidden border border-slate-300 relative`}>
      <MapContainer center={center} zoom={13} className="w-full h-full" scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap center={center} />
        <ClickSelector onSelect={onChange} />
        {value && typeof value.lat === 'number' && typeof value.lng === 'number' && (
          <Marker position={[value.lat, value.lng]} icon={createPinIcon('#15803D', 30)} />
        )}
      </MapContainer>
    </div>
  );
}

export function ReadOnlyPinMap({ lat, lng, label, height = 'h-64' }) {
  const center = [lat, lng];
  return (
    <div className={`w-full ${height} rounded-xl overflow-hidden border border-slate-200 relative`}>
      <MapContainer center={center} zoom={15} className="w-full h-full" scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap center={center} zoom={15} />
        <Marker position={center} icon={createPinIcon('#15803D', 28)}>
          {label && <Popup>{label}</Popup>}
        </Marker>
      </MapContainer>
    </div>
  );
}

export function ComplaintsMap({
  complaints = [],
  center = KARACHI_CENTER,
  zoom = 12,
  height = 'h-80',
  onSelect = null,
  radiusMeters = null,
}) {
  return (
    <div className={`w-full ${height} rounded-xl overflow-hidden border border-slate-200 relative`}>
      <MapContainer center={center} zoom={zoom} className="w-full h-full" scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap center={center} zoom={zoom} />
        {radiusMeters && (
          <Circle
            center={center}
            radius={radiusMeters}
            pathOptions={{ color: '#15803D', fillColor: '#16A34A', fillOpacity: 0.08, weight: 1.5 }}
          />
        )}
        {complaints.map((c) => {
          const coords = c.location?.coordinates;
          if (!coords || coords.length !== 2) return null;
          const [lng, lat] = coords;
          return (
            <Marker
              key={c.id || c._id || c.code}
              position={[lat, lng]}
              icon={createPinIcon(getPriorityColor(c.priorityLevel), 26)}
            >
              <Popup>
                <div className="text-xs space-y-1 min-w-[160px]">
                  <p className="font-semibold text-[#14532D]">{c.code} — {c.category}</p>
                  <p className="text-slate-600">{c.area} · {STATUS_LABELS[c.status] || c.status}</p>
                  <p className="text-slate-700">
                    Priority: <strong>{c.priorityLevel}</strong> ({c.effectiveScore})
                  </p>
                  {typeof c.distanceMeters === 'number' && (
                    <p className="text-slate-500">Approx. {c.distanceMeters} m away</p>
                  )}
                  {onSelect && (
                    <button
                      type="button"
                      onClick={() => onSelect(c)}
                      className="mt-1 text-[#15803D] font-medium underline cursor-pointer"
                    >
                      View details
                    </button>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}

export function HotspotMap({ hotspots = [], selectedId, onSelectHotspot, height = 'h-96' }) {
  return (
    <div className={`w-full ${height} rounded-xl overflow-hidden border border-slate-200 relative`}>
      <MapContainer center={KARACHI_CENTER} zoom={11} className="w-full h-full" scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {hotspots.map((h) => {
          const color =
            h.level === 'High' ? '#DC2626' : h.level === 'Medium' ? '#D97706' : '#15803D';
          const isSelected = selectedId === h.id;
          return (
            <Circle
              key={h.id}
              center={[h.centerLat, h.centerLng]}
              radius={250 + h.count * 45}
              pathOptions={{
                color,
                fillColor: color,
                fillOpacity: isSelected ? 0.45 : 0.25,
                weight: isSelected ? 3 : 1.5,
              }}
              eventHandlers={{
                click: () => onSelectHotspot?.(h),
              }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-slate-900">{h.area} ({h.level} Hotspot)</p>
                  <p>Score: <strong>{h.score}</strong> / 100</p>
                  <p>{h.count} complaints · {h.unresolved} unresolved</p>
                </div>
              </Popup>
            </Circle>
          );
        })}
      </MapContainer>
    </div>
  );
}
