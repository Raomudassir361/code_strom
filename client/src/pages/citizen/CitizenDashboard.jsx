import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PlusCircle } from 'lucide-react';
import api from '../../api/client.js';
import { ComplaintsMap } from '../../components/Maps.jsx';
import {
  Badge,
  Button,
  Card,
  DemoNotice,
  EmptyState,
  ErrorState,
  Spinner,
  StatCard,
} from '../../components/ui.jsx';
import {
  extractErrorMessage,
  formatDate,
  formatDateTime,
  KARACHI_CENTER,
  STATUS_LABELS,
} from '../../constants.js';

export default function CitizenDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [nearby, setNearby] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, nearbyRes] = await Promise.all([
        api.get('/analytics/me'),
        api.get('/complaints/nearby', {
          params: { lat: KARACHI_CENTER[0], lng: KARACHI_CENTER[1], radius: 5000 },
        }),
      ]);
      setData(meRes.data);
      setNearby(nearbyRes.data.complaints || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Spinner label="Loading your dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const counts = data?.counts || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
            Citizen Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track your waste reports and nearby neighborhood activity.
          </p>
        </div>
        <Link to="/citizen/report">
          <Button>
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            Report Waste
          </Button>
        </Link>
      </div>

      {data?.hasDemoData && <DemoNotice />}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard label="Total Reports" value={counts.total ?? 0} tone="brand" />
        <StatCard label="Pending" value={counts.pending ?? 0} />
        <StatCard label="Assigned" value={counts.assigned ?? 0} sublabel="Includes accepted" />
        <StatCard label="In Progress" value={counts.inProgress ?? 0} tone="amber" />
        <StatCard label="Awaiting Verify" value={counts.awaitingVerification ?? 0} />
        <StatCard label="Verified" value={counts.verified ?? 0} tone="brand" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Complaints
            </h2>
            <Link to="/citizen/complaints" className="text-xs font-medium text-[#15803D] hover:underline">
              View all
            </Link>
          </div>

          {data?.recent?.length === 0 ? (
            <EmptyState
              title="No reports submitted yet"
              description="Submit your first waste report with a photo and map location."
              action={
                <Link to="/citizen/report">
                  <Button size="sm">Report Waste</Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recent.map((c) => (
                <Link
                  key={c.id}
                  to={`/citizen/complaints/${c.id}`}
                  className="py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      <span className="font-mono text-[#14532D] mr-2">{c.code}</span>
                      {c.category}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {c.area} · {formatDate(c.createdAt)} · Score{' '}
                      <span className="tabular-nums font-mono">{c.effectiveScore}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge type="priority" value={c.priorityLevel} />
                    <Badge type="status" value={c.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Recent Updates
          </h2>
          {data?.updates?.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No status updates yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.updates.map((u, idx) => (
                <li key={`${u.code}-${idx}`} className="text-xs border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/citizen/complaints/${u.complaintId}`}
                      className="font-mono font-semibold text-[#14532D] hover:underline"
                    >
                      {u.code}
                    </Link>
                    <span className="text-slate-400">{formatDateTime(u.at)}</span>
                  </div>
                  <p className="text-slate-700 mt-0.5">
                    Status changed to <strong>{STATUS_LABELS[u.to] || u.to}</strong>
                  </p>
                  {u.note && <p className="text-slate-500 mt-0.5">{u.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Nearby Reports Map
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Open complaints within 5 km of central Karachi. Click a pin for details.
            </p>
          </div>
          <Link to="/citizen/nearby" className="text-xs font-medium text-[#15803D] hover:underline">
            Explore nearby
          </Link>
        </div>
        <ComplaintsMap
          complaints={nearby}
          center={KARACHI_CENTER}
          zoom={12}
          height="h-72"
          onSelect={(c) => navigate(`/citizen/complaints/${c.id}`)}
        />
      </Card>
    </div>
  );
}
