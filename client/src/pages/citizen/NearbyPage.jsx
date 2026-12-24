import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { LocateFixed, ThumbsUp } from 'lucide-react';
import api from '../../api/client.js';
import { ComplaintsMap } from '../../components/Maps.jsx';
import { useToast } from '../../components/Toast.jsx';
import {
  Badge,
  Button,
  Card,
  DemoNotice,
  EmptyState,
  ErrorState,
  SafeImage,
  Select,
  Spinner,
} from '../../components/ui.jsx';
import {
  AREA_COORDS,
  AREAS,
  extractErrorMessage,
  formatDate,
  getImageUrl,
  KARACHI_CENTER,
} from '../../constants.js';

export default function NearbyPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [selectedArea, setSelectedArea] = useState('Saddar');
  const [center, setCenter] = useState(AREA_COORDS.Saddar || { lat: KARACHI_CENTER[0], lng: KARACHI_CENTER[1] });
  const [radius, setRadius] = useState(2000);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/complaints/nearby', {
        params: { lat: center.lat, lng: center.lng, radius },
      });
      setItems(res.data.complaints || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, radius]);

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenter({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        toast.success('Showing reports around your location.');
      },
      () => toast.error('Unable to read your location.')
    );
  };

  const toggleSupport = async (item) => {
    try {
      if (item.hasSupported) {
        const res = await api.delete(`/complaints/${item.id}/support`);
        setItems((prev) =>
          prev.map((c) =>
            c.id === item.id
              ? {
                  ...c,
                  hasSupported: false,
                  supportCount: res.data.supportCount,
                  effectiveScore: res.data.effectiveScore,
                  priorityLevel: res.data.priorityLevel,
                }
              : c
          )
        );
        toast.info('Support removed.');
      } else {
        const res = await api.post(`/complaints/${item.id}/support`);
        setItems((prev) =>
          prev.map((c) =>
            c.id === item.id
              ? {
                  ...c,
                  hasSupported: true,
                  supportCount: res.data.supportCount,
                  effectiveScore: res.data.effectiveScore,
                  priorityLevel: res.data.priorityLevel,
                }
              : c
          )
        );
        toast.success('Support added. Priority score updated.');
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
          Nearby Complaints
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Public reports within your chosen radius. Reporter contact details are never exposed.
        </p>
      </div>

      {items.some((i) => i.isDemo) && <DemoNotice />}

      <Card padding="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <Select
            label="Area center"
            value={selectedArea}
            onChange={(e) => {
              const area = e.target.value;
              setSelectedArea(area);
              if (AREA_COORDS[area]) setCenter(AREA_COORDS[area]);
            }}
          >
            {AREAS.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </Select>

          <Select
            label="Search radius"
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
          >
            <option value={1000}>1 km</option>
            <option value={2000}>2 km (default)</option>
            <option value={3500}>3.5 km</option>
            <option value={5000}>5 km (max)</option>
          </Select>

          <Button variant="soft" onClick={handleUseGPS}>
            <LocateFixed className="w-4 h-4" aria-hidden="true" />
            Use my location
          </Button>
        </div>
      </Card>

      <Card padding="p-3">
        <ComplaintsMap
          complaints={items}
          center={[center.lat, center.lng]}
          zoom={radius <= 1500 ? 14 : radius <= 2500 ? 13 : 12}
          radiusMeters={radius}
          height="h-80"
          onSelect={(c) => navigate(`/citizen/complaints/${c.id}`)}
        />
      </Card>

      {loading ? (
        <Spinner label="Finding nearby reports..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No reports in this radius"
          description="Try widening the radius or choosing a different Karachi area."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((c) => (
            <Card key={c.id} padding="p-4" className="flex flex-col gap-3">
              <div className="flex gap-3">
                <SafeImage
                  src={getImageUrl(c.beforeImage)}
                  alt={c.code}
                  className="w-24 h-20 rounded-lg object-cover bg-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-[#14532D]">{c.code}</span>
                    <span className="text-xs text-slate-500">~{c.distanceMeters} m away</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 mt-0.5 truncate">{c.category}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {c.area} · {formatDate(c.createdAt)}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <Badge type="priority" value={c.priorityLevel} />
                    <Badge type="status" value={c.status} />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-600 tabular-nums">
                  {c.supportCount} supporter{c.supportCount === 1 ? '' : 's'} · Score{' '}
                  <strong className="font-mono">{c.effectiveScore}</strong>
                </span>
                <div className="flex items-center gap-2">
                  {c.canSupport && (
                    <Button
                      size="sm"
                      variant={c.hasSupported ? 'primary' : 'soft'}
                      onClick={() => toggleSupport(c)}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      {c.hasSupported ? 'Supported' : 'Support'}
                    </Button>
                  )}
                  <Link to={`/citizen/complaints/${c.id}`}>
                    <Button size="sm" variant="secondary">Details</Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
