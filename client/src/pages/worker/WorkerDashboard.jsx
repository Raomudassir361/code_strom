import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/client.js';
import {
  Badge,
  Card,
  DemoNotice,
  EmptyState,
  ErrorState,
  Spinner,
  StatCard,
} from '../../components/ui.jsx';
import { extractErrorMessage, formatDateTime, STATUS_LABELS } from '../../constants.js';

export default function WorkerDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics/me');
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Spinner label="Loading worker dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const counts = data?.counts || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
          Worker Dashboard
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Accept assigned cleanup tasks, start fieldwork, and submit after-cleanup photos.
        </p>
      </div>

      {data?.hasDemoData && <DemoNotice />}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard label="Awaiting Acceptance" value={counts.awaitingAcceptance ?? 0} tone="amber" />
        <StatCard label="Active Tasks" value={counts.active ?? 0} tone="brand" />
        <StatCard label="In Progress" value={counts.inProgress ?? 0} />
        <StatCard label="Submitted" value={counts.submitted ?? 0} />
        <StatCard label="Verified" value={counts.verified ?? 0} tone="brand" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Active Assigned Tasks
            </h2>
            <Link to="/worker/tasks" className="text-xs font-medium text-[#15803D] hover:underline">
              Open task queue
            </Link>
          </div>

          {data?.activeTasks?.length === 0 ? (
            <EmptyState
              title="No active tasks right now"
              description="New tasks assigned to you by an administrator will appear here."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.activeTasks.map((t) => (
                <Link
                  key={t.id}
                  to={`/worker/tasks/${t.id}`}
                  className="py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      <span className="font-mono text-[#14532D] mr-2">{t.code}</span>
                      {t.category}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t.area} · Priority score{' '}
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

        <Card className="lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Recent Activity
          </h2>
          {data?.recentActivity?.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">No recent activity yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.recentActivity.map((act, idx) => (
                <li key={`${act.code}-${idx}`} className="text-xs border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#14532D]">{act.code}</span>
                    <span className="text-slate-400">{formatDateTime(act.at)}</span>
                  </div>
                  <p className="text-slate-700 mt-0.5">{STATUS_LABELS[act.to] || act.to}</p>
                  {act.note && <p className="text-slate-500 mt-0.5">{act.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
