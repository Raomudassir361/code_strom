import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/client.js';
import { HotspotMap } from '../../components/Maps.jsx';
import {
  Badge,
  Card,
  DemoNotice,
  EmptyState,
  ErrorState,
  Spinner,
  StatCard,
} from '../../components/ui.jsx';
import { extractErrorMessage, formatDate } from '../../constants.js';

export default function AdminHotspotsPage() {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/hotspots');
      setData(res.data);
      setSelected(res.data.hotspots?.[0] || null);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Spinner label="Computing waste hotspots..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const hotspots = data?.hotspots || [];
  const summary = data?.summary || { totalHotspots: 0, high: 0, medium: 0, low: 0 };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
          Hotspot Map
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          0.005° grid clusters over the past 90 days plus all unresolved complaints (minimum 2 per
          cell). Click a circle or row to inspect its complaints.
        </p>
      </div>

      {data?.hasDemoData && <DemoNotice />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Hotspots" value={summary.totalHotspots} tone="brand" />
        <StatCard label="High Severity" value={summary.high} tone="critical" />
        <StatCard label="Medium Severity" value={summary.medium} tone="amber" />
        <StatCard label="Low Severity" value={summary.low} />
      </div>

      {hotspots.length === 0 ? (
        <EmptyState
          title="No hotspot clusters detected yet"
          description="At least 2 complaints inside the same 0.005° grid cell are required to form a hotspot."
        />
      ) : (
        <>
          <Card padding="p-3">
            <HotspotMap
              hotspots={hotspots}
              selectedId={selected?.id}
              onSelectHotspot={(h) => setSelected(h)}
              height="h-96"
            />
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7 overflow-x-auto" padding="p-0">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Area</th>
                    <th className="px-4 py-3 text-right">Score</th>
                    <th className="px-4 py-3">Level</th>
                    <th className="px-4 py-3 text-right">Reports</th>
                    <th className="px-4 py-3 text-right">Unresolved</th>
                    <th className="px-4 py-3 text-right">Avg Priority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hotspots.map((h) => (
                    <tr
                      key={h.id}
                      onClick={() => setSelected(h)}
                      className={`cursor-pointer transition-colors ${
                        selected?.id === h.id ? 'bg-[#F0FDF4]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3 font-medium text-slate-900">{h.area}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                        {h.score}
                      </td>
                      <td className="px-4 py-3">
                        <Badge type="hotspot" value={h.level} />
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{h.count}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{h.unresolved}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{h.avgPriority}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card className="lg:col-span-5">
              {selected ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#14532D]">
                        {selected.area} Cluster
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {selected.centerLat.toFixed(4)}, {selected.centerLng.toFixed(4)}
                      </p>
                    </div>
                    <Badge type="hotspot" value={selected.level} />
                  </div>
                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {selected.complaints?.map((c) => (
                      <Link
                        key={c.id}
                        to={`/admin/complaints/${c.id}`}
                        className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 truncate">
                            <span className="font-mono text-[#14532D] mr-1.5">{c.code}</span>
                            {c.category}
                          </p>
                          <p className="text-[11px] text-slate-500">{formatDate(c.createdAt)}</p>
                        </div>
                        <Badge type="status" value={c.status} />
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500 text-center py-6">
                  Select a hotspot to inspect its complaints.
                </p>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
