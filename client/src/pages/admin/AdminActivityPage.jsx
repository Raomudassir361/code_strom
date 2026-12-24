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
} from '../../components/ui.jsx';
import { extractErrorMessage, formatDateTime, STATUS_LABELS } from '../../constants.js';

export default function AdminActivityPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics/activity');
      setEvents(res.data.events || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest tracking-tight">
          Activity History
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Append-only audit log of complaint status transitions across citizens, admins, and field
          workers.
        </p>
      </div>

      {events.some((e) => e.isDemo) && <DemoNotice />}

      {loading ? (
        <Spinner label="Loading activity history..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : events.length === 0 ? (
        <EmptyState title="No activity recorded yet" description="Status transitions will appear here automatically." />
      ) : (
        <Card padding="p-0" className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Complaint</th>
                <th className="px-4 py-3">Transition</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((e, idx) => (
                <tr key={idx} className="hover:bg-slate-50 text-xs">
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    {formatDateTime(e.at)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Link
                      to={`/admin/complaints/${e.complaintId}`}
                      className="font-mono font-semibold text-forest hover:underline"
                    >
                      {e.code}
                    </Link>
                    <span className="text-slate-500 ml-2">{e.area}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {e.from ? `${STATUS_LABELS[e.from] || e.from} → ` : ''}
                    <Badge type="status" value={e.to} />
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                    {e.actorName} ({e.actorRole})
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{e.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
