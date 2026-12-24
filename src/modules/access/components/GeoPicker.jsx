import { useEffect, useMemo } from 'react';
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/shared/theme/ThemeContext';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';
import { tileConfig } from '@/modules/attendance/components/AttendanceMap';

/** Default view: Dubai */
export const DEFAULT_CENTER = { lat: 25.2048, lng: 55.2708 };

const pin = L.divIcon({
  className: 'fb-marker',
  html: '<span class="fb-marker__pin is-selected" style="--pin:#1f6c5d">●</span>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function ClickToSet({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

/** Keep the point and its radius in view when they change */
function Follow({ point, radius }) {
  const map = useMap();
  useEffect(() => {
    if (!point) return;
    const bounds = L.latLng(point.lat, point.lng).toBounds(Math.max(60, (radius || 100) * 2.6));
    map.fitBounds(bounds, { animate: true, maxZoom: 18 });
  }, [map, point?.lat, point?.lng, radius]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

const round = (n) => Math.round(n * 1e6) / 1e6;

/**
 * Pick a point and see its radius: click the map, drag the pin, or use this device's location.
 * value: { lat, lng } | null; onChange gets { lat, lng } rounded to 6 decimals (~10 cm).
 */
export function GeoPicker({ value, radius, onChange, className }) {
  const { theme } = useTheme();
  const tiles = tileConfig(theme);
  const center = value ?? DEFAULT_CENTER;
  const set = (p) => onChange({ lat: round(p.lat), lng: round(p.lng) });

  const handlers = useMemo(() => ({ dragend: (e) => set(e.target.getLatLng()) }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const locate = () => {
    if (!navigator.geolocation) return toast.error('This browser cannot share its location');
    navigator.geolocation.getCurrentPosition(
      (pos) => set({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => toast.error('Location permission was denied'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div className={cn('relative isolate overflow-hidden rounded-xl border border-line', className)}>
      <MapContainer center={[center.lat, center.lng]} zoom={value ? 16 : 11} className="h-64 w-full" scrollWheelZoom attributionControl>
        <TileLayer url={tiles.url} attribution={tiles.attribution} maxZoom={tiles.maxZoom} className={tiles.className} />
        <ClickToSet onPick={set} />
        {value && (
          <>
            {radius > 0 && <Circle center={[value.lat, value.lng]} radius={radius} pathOptions={{ color: '#1f6c5d', fillColor: '#1f6c5d', fillOpacity: 0.15, weight: 2 }} />}
            <Marker position={[value.lat, value.lng]} icon={pin} draggable eventHandlers={handlers} />
          </>
        )}
        <Follow point={value} radius={radius} />
      </MapContainer>
      <div className="pointer-events-none absolute inset-x-2 top-2 z-[500] flex items-start justify-between gap-2">
        <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg bg-surface/95 px-2.5 py-1.5 text-[11px] text-ink-muted shadow-sm ring-1 ring-line backdrop-blur">
          <MapPin className="size-3.5 text-brand-600" aria-hidden="true" />
          {value ? 'Drag the pin or click to move it' : 'Click the map to place the pin'}
        </span>
        <Button size="sm" variant="secondary" icon={Crosshair} onClick={locate} className="pointer-events-auto shadow-sm">
          My location
        </Button>
      </div>
    </div>
  );
}

/** Read-only overview of several blocks / locations with their radius */
export function AreasMap({ areas, selectedId, onSelect, className }) {
  const { theme } = useTheme();
  const tiles = tileConfig(theme);
  const pts = areas.filter((a) => a.point);
  return (
    <div className={cn('relative isolate overflow-hidden rounded-xl border border-line', className)}>
      <MapContainer center={[DEFAULT_CENTER.lat, DEFAULT_CENTER.lng]} zoom={10} className="size-full min-h-72" scrollWheelZoom>
        <TileLayer url={tiles.url} attribution={tiles.attribution} maxZoom={tiles.maxZoom} className={tiles.className} />
        {pts.map((a) => {
          const on = String(a.id) === String(selectedId);
          const color = a.active ? '#1f6c5d' : '#71717a';
          return (
            <Circle
              key={a.id}
              center={[a.point.lat, a.point.lng]}
              radius={a.radius || 50}
              pathOptions={{ color, fillColor: color, fillOpacity: on ? 0.35 : 0.15, weight: on ? 3 : 2, dashArray: a.active ? undefined : '6 4' }}
              eventHandlers={{ click: () => onSelect?.(a.id) }}
            />
          );
        })}
        <FitAll areas={pts} selectedId={selectedId} />
      </MapContainer>
      {!pts.length && (
        <div className="absolute inset-0 z-[500] grid place-items-center bg-surface/60 text-sm text-ink-muted backdrop-blur-[1px]">No blocks with coordinates yet</div>
      )}
    </div>
  );
}

function FitAll({ areas, selectedId }) {
  const map = useMap();
  const key = areas.map((a) => `${a.id}:${a.point.lat},${a.point.lng},${a.radius}`).join('|');
  useEffect(() => {
    const sel = areas.find((a) => String(a.id) === String(selectedId));
    const list = sel ? [sel] : areas;
    if (!list.length) return;
    let bounds = null;
    for (const a of list) {
      const b = L.latLng(a.point.lat, a.point.lng).toBounds(Math.max(80, (a.radius || 50) * 2.4));
      bounds = bounds ? bounds.extend(b) : b;
    }
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 17 });
  }, [map, key, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
