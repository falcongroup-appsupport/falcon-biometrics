import { useEffect, useMemo, useRef } from 'react';
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPinOff } from 'lucide-react';
import { useTheme } from '@/shared/theme/ThemeContext';
import { cn } from '@/shared/utils/cn';
import { formatTime } from '@/shared/utils/format';
import { attendanceTimeOf, employeeName, locationOf } from '@/shared/utils/entity';

const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const CARTO_KEY = import.meta.env.VITE_CARTO_BASEMAP_KEY;

/**
 * Basemap:
 * - VITE_CARTO_BASEMAP_KEY set → CARTO raster tiles (Dark Matter / Voyager), which need a free key.
 * - otherwise → OpenStreetMap standard tiles (no key); dark theme applies a CSS filter to the tiles only.
 */
export const tileConfig = (theme) =>
  CARTO_KEY
    ? {
        url: `https://basemaps.cartocdn.com/rastertiles/${theme === 'dark' ? 'dark_all' : 'voyager'}/{z}/{x}/{y}.png?key=${CARTO_KEY}`,
        attribution: `${OSM_ATTRIBUTION} &copy; <a href="https://carto.com/attributions">CARTO</a>`,
        maxZoom: 20,
        className: undefined,
      }
    : {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: OSM_ATTRIBUTION,
        maxZoom: 19,
        className: theme === 'dark' ? 'fb-tiles-dark' : undefined,
      };

const COLORS = {
  CHECK_IN: { light: '#257de0', dark: '#338ced' },
  CHECK_OUT: { light: '#f47230', dark: '#e76624' },
};

const markerIcon = (label, type, theme, selected) =>
  L.divIcon({
    className: 'fb-marker',
    html: `<span class="fb-marker__pin${selected ? ' is-selected' : ''}" style="--pin:${COLORS[type]?.[theme] ?? '#71717a'}">${label}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });

/** Records with coordinates, in chronological order, numbered 1…n */
export const toMapPoints = (records = []) =>
  records
    .filter((r) => {
      const l = locationOf(r);
      return l?.latitude != null && l?.longitude != null;
    })
    .map((r, i) => {
      const l = locationOf(r);
      return { id: r.id, n: i + 1, lat: Number(l.latitude), lng: Number(l.longitude), accuracy: l.accuracy, record: r };
    });

function FitBounds({ points }) {
  const map = useMap();
  const key = points.map((p) => p.id).join(',');
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 18);
      return;
    }
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 18 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

function FocusSelected({ point, markerRefs }) {
  const map = useMap();
  useEffect(() => {
    if (!point) return;
    map.flyTo([point.lat, point.lng], Math.max(map.getZoom(), 18), { duration: 0.6 });
    const t = setTimeout(() => markerRefs.current[point.id]?.openPopup(), 650);
    return () => clearTimeout(t);
  }, [map, point, markerRefs]);
  return null;
}

/**
 * Leaflet map of attendance locations.
 * points: from toMapPoints(); selectedId highlights + flies to a point; onSelect(id) on marker click.
 */
export function AttendanceMap({ points, selectedId, onSelect, showPath = true, showAccuracy = true, className }) {
  const { theme } = useTheme();
  const markerRefs = useRef({});
  const selected = useMemo(() => points.find((p) => p.id === selectedId), [points, selectedId]);
  const tiles = tileConfig(theme);

  if (!points.length) {
    return (
      <div className={cn('grid place-items-center rounded-xl border border-dashed border-line bg-surface-2/50 text-center', className)}>
        <div className="px-6 py-10">
          <MapPinOff className="mx-auto size-6 text-ink-faint" aria-hidden="true" />
          <p className="mt-2 text-sm text-ink-muted">No GPS location recorded</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('isolate overflow-hidden rounded-xl border border-line', className)}>
      <MapContainer
        center={[points[0].lat, points[0].lng]}
        zoom={17}
        maxZoom={tiles.maxZoom}
        scrollWheelZoom={false}
        className="size-full"
        attributionControl
      >
        <TileLayer
          key={`${theme}-${tiles.url}`}
          url={tiles.url}
          attribution={tiles.attribution}
          maxZoom={tiles.maxZoom}
          className={tiles.className}
        />
        <FitBounds points={points} />
        <FocusSelected point={selected} markerRefs={markerRefs} />

        {showPath && points.length > 1 && (
          <Polyline
            positions={points.map((p) => [p.lat, p.lng])}
            pathOptions={{ color: theme === 'dark' ? '#a1a1aa' : '#52525b', weight: 2, dashArray: '4 6', opacity: 0.7 }}
          />
        )}

        {showAccuracy &&
          points.map(
            (p) =>
              p.accuracy != null && (
                <Circle
                  key={`acc-${p.id}`}
                  center={[p.lat, p.lng]}
                  radius={Number(p.accuracy)}
                  pathOptions={{
                    color: COLORS[p.record.attendanceType]?.[theme] ?? '#71717a',
                    weight: 1,
                    fillOpacity: p.id === selectedId ? 0.18 : 0.06,
                    opacity: 0.5,
                  }}
                />
              ),
          )}

        {points.map((p) => (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={markerIcon(p.n, p.record.attendanceType, theme, p.id === selectedId)}
            zIndexOffset={p.id === selectedId ? 1000 : p.n}
            ref={(ref) => {
              if (ref) markerRefs.current[p.id] = ref;
            }}
            eventHandlers={{ click: () => onSelect?.(p.id) }}
          >
            <Popup>
              <div className="fb-popup">
                <p className="fb-popup__title">
                  #{p.n} · {p.record.attendanceType === 'CHECK_OUT' ? 'Check-out' : 'Check-in'} · {formatTime(attendanceTimeOf(p.record))}
                </p>
                <p className="fb-popup__sub">{employeeName(p.record)}</p>
                {locationOf(p.record)?.address && <p className="fb-popup__addr">{locationOf(p.record).address}</p>}
                <p className="fb-popup__meta">
                  {p.lat.toFixed(6)}, {p.lng.toFixed(6)}
                  {p.accuracy != null && ` · ± ${Math.round(p.accuracy)} m`}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
