import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import api from '../../api/client.js';
import { ReadOnlyPinMap } from '../../components/Maps.jsx';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Spinner,
  StatCard,
} from '../../components/ui.jsx';
import { extractErrorMessage, formatDate } from '../../constants.js';

export default function AdminWorkerDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/workers/${id}`);
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <Spinner label="Loading worker details..." />;
  if (error || !data?.worker) return <ErrorState message={error || 'Worker not found.'} onRetry={load} />;

  const { worker, tasks } = data;
  const [lng, lat] = worker.baseLocation.coordinates;

  return (
    <div className="space-y-6 max-w-5xl">
      <Link
        to="/admin/workers"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Workers
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-[#14532D]">{worker.fullName}</h1>
            <Badge type="availability" value={worker.availability} />
            <Badge type="account" value={worker.isActive ? 'Active' : 'Inactive'} />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {worker.email} {worker.phone ? `· ${worker.phone}` : ''} · Assigned Area:{' '}
            <strong>{worker.assignedArea}</strong>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Active Tasks" value={worker.activeTasks} tone="amber" />
        <StatCard label="Awaiting Verify" value={worker.submittedTasks} />
        <StatCard label="Verified" value={worker.verifiedTasks} tone="brand" />
        <StatCard label="Total Assigned" value={worker.totalTasks} />
      </div>

      <Card>
        <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
          Base Location
        </h2>
        <ReadOnlyPinMap lat={lat} lng={lng} label={`${worker.fullName} — Base`} height="h-60" />
        <p className="text-xs font-mono text-slate-500 mt-2 tabular-nums">
          {lat.toFixed(6)}, {lng.toFixed(6)}
        </p>
      </Card>

      <Card>
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          Assigned Tasks & Workload
        </h2>
        {tasks.length === 0 ? (
          <EmptyState
            title="No assigned tasks"
            description="Complaints assigned to this worker will appear here."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {tasks.map((t) => (
              <Link
                key={t._id}
                to={`/admin/complaints/${t._id}`}
                className="py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    <span className="font-mono text-[#14532D] mr-2">{t.code}</span>
                    {t.category}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t.area} · Assigned {formatDate(t.assignedAt || t.createdAt)} · Score{' '}
                    <span className="font-mono tabular-nums">{t.effectiveScore}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge type="priority" value={t.priorityLevel} />
                  <Badge type="status" value={t.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
