import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../api/client.js';
import { Card, DemoNotice, ErrorState, Spinner, StatCard } from '../../components/ui.jsx';
import { extractErrorMessage, STATUS_LABELS } from '../../constants.js';

const PRIORITY_COLORS = {
  Critical: '#DC2626',
  High: '#EA580C',
  Medium: '#D97706',
  Low: '#15803D',
};

export default function AdminAnalyticsPage() {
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

  if (loading) return <Spinner label="Loading analytics..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const hotspotData = [
    { name: 'High', value: data?.hotspotDistribution?.High ?? 0, color: '#DC2626' },
    { name: 'Medium', value: data?.hotspotDistribution?.Medium ?? 0, color: '#D97706' },
    { name: 'Low', value: data?.hotspotDistribution?.Low ?? 0, color: '#15803D' },
  ];

  const statusData = (data?.byStatus || []).map((s) => ({
    name: STATUS_LABELS[s.status]?.replace('Awaiting Verification', 'Awaiting') || s.status,
    count: s.count,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest tracking-tight">
          Analytics
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Distribution charts computed directly from live MongoDB complaint and worker records.
        </p>
      </div>

      {data?.hasDemoData && <DemoNotice />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Complaints" value={data?.counts?.total ?? 0} tone="brand" />
        <StatCard label="Verified Complaints" value={data?.counts?.verified ?? 0} tone="brand" />
        <StatCard
          label="Avg Time to Verify"
          value={
            data?.avgVerificationHours !== null && data?.avgVerificationHours !== undefined
              ? `${data.avgVerificationHours} h`
              : '—'
          }
          sublabel="Verified complaints only"
        />
        <StatCard label="Pending Duplicates" value={data?.counts?.pendingDuplicates ?? 0} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            By Category
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.byCategory || []}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="category" width={130} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#15803D" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            By Status
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 8, right: 8, left: -16, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-15} textAnchor="end" interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#14532D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            By Priority Level
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.byPriority || []} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="level" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {(data?.byPriority || []).map((entry) => (
                    <Cell key={entry.level} fill={PRIORITY_COLORS[entry.level] || '#15803D'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Hotspot Distribution
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={hotspotData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {hotspotData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          Worker Task Distribution
        </h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data?.workerDistribution || []}
              margin={{ top: 8, right: 16, left: -16, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="fullName" tick={{ fontSize: 11 }} angle={-10} textAnchor="end" interval={0} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="active" name="Active Tasks" fill="#D97706" radius={[4, 4, 0, 0]} />
              <Bar dataKey="verified" name="Verified Tasks" fill="#15803D" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
