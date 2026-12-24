import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../api/client.js';
import {
  Badge,
  Card,
  DemoNotice,
  ErrorState,
  Spinner,
  StatCard,
} from '../../components/ui.jsx';
import { extractErrorMessage, formatDate, formatDateTime, STATUS_LABELS } from '../../constants.js';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics/summary');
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

  if (loading) return <Spinner label="Loading operations dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const counts = data?.counts || {};
  const statusChart = (data?.byStatus || []).map((s) => ({
    name: STATUS_LABELS[s.status]?.replace('Awaiting Verification', 'Awaiting') || s.status,
    count: s.count,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
          Admin Operations Dashboard
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Live counts from MongoDB across Karachi complaints, verification queue, hotspots, and
          field worker workload.
        </p>
      </div>

      {data?.hasDemoData && <DemoNotice />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Complaints" value={counts.total ?? 0} tone="brand" />
        <StatCard label="Pending" value={counts.pending ?? 0} />
        <StatCard label="Assigned" value={counts.assigned ?? 0} sublabel="Includes accepted" />
        <StatCard label="In Progress" value={counts.inProgress ?? 0} tone="amber" />
        <StatCard label="Awaiting Verification" value={counts.awaitingVerification ?? 0} />
        <StatCard label="Verified" value={counts.verified ?? 0} tone="brand" />
        <StatCard label="Critical Unresolved" value={counts.critical ?? 0} tone="critical" />
        <StatCard label="Active Workers" value={counts.activeWorkers ?? 0} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Complaints by Status
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChart} margin={{ top: 8, right: 8, left: -16, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-15} textAnchor="end" interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#15803D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Complaints by Category
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.byCategory || []}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="category" width={125} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#14532D" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              High-Priority Unresolved
            </h2>
            <Link to="/admin/complaints" className="text-xs font-medium text-[#15803D] hover:underline">
              Manage all
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data?.highPriority?.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">No unresolved complaints.</p>
            ) : (
              data.highPriority.map((c) => (
                <Link
                  key={c.id}
                  to={`/admin/complaints/${c.id}`}
                  className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      <span className="font-mono text-[#14532D] mr-2">{c.code}</span>
                      {c.category}
                    </p>
                    <p className="text-xs text-slate-500">
                      {c.area} · Score <span className="font-mono tabular-nums">{c.effectiveScore}</span>
                    </p>
                  </div>
                  <Badge type="priority" value={c.priorityLevel} />
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Complaints
            </h2>
            <Link to="/admin/verification" className="text-xs font-medium text-[#15803D] hover:underline">
              Verification ({counts.awaitingVerification ?? 0})
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data?.recent?.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">No complaints yet.</p>
            ) : (
              data.recent.map((c) => (
                <Link
                  key={c.id}
                  to={`/admin/complaints/${c.id}`}
                  className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      <span className="font-mono text-[#14532D] mr-2">{c.code}</span>
                      {c.category}
                    </p>
                    <p className="text-xs text-slate-500">
                      {c.area} · {formatDate(c.createdAt)}
                    </p>
                  </div>
                  <Badge type="status" value={c.status} />
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900">Hotspot Summary</h2>
            <Link to="/admin/hotspots" className="text-xs font-medium text-[#15803D] hover:underline">
              Open map
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 rounded-lg bg-red-50 border border-red-200">
              <p className="text-lg font-bold text-red-800 tabular-nums">{data?.hotspotDistribution?.High ?? 0}</p>
              <p className="text-[11px] text-red-700">High</p>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <p className="text-lg font-bold text-amber-800 tabular-nums">{data?.hotspotDistribution?.Medium ?? 0}</p>
              <p className="text-[11px] text-amber-700">Medium</p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <p className="text-lg font-bold text-emerald-800 tabular-nums">{data?.hotspotDistribution?.Low ?? 0}</p>
              <p className="text-[11px] text-emerald-700">Low</p>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 text-xs text-slate-600">
            Average verification time:{' '}
            <strong>
              {data?.avgVerificationHours !== null && data?.avgVerificationHours !== undefined
                ? `${data.avgVerificationHours} hours`
                : 'No verified complaints yet'}
            </strong>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">Worker Workload</h2>
            <Link to="/admin/workers" className="text-xs font-medium text-[#15803D] hover:underline">
              Manage
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.workerDistribution || []).slice(0, 5).map((w) => (
              <div key={w.workerId} className="py-2 flex items-center justify-between text-xs gap-2">
                <div className="min-w-0">
                  <Link to={`/admin/workers/${w.workerId}`} className="font-medium text-slate-900 hover:underline truncate block">
                    {w.fullName}
                  </Link>
                  <span className="text-slate-500">{w.assignedArea}</span>
                </div>
                <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  {w.active} active · {w.verified} done
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">Recent Activity</h2>
            <Link to="/admin/activity" className="text-xs font-medium text-[#15803D] hover:underline">
              View all
            </Link>
          </div>
          <ul className="space-y-2.5">
            {(data?.recentActivity || []).slice(0, 5).map((act, idx) => (
              <li key={idx} className="text-xs border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                <div className="flex justify-between gap-2">
                  <span className="font-mono font-semibold text-[#14532D]">{act.code}</span>
                  <span className="text-slate-400">{formatDateTime(act.at)}</span>
                </div>
                <p className="text-slate-600 mt-0.5">
                  {STATUS_LABELS[act.to] || act.to} ({act.actorRole})
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
