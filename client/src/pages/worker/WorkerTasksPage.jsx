import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/client.js';
import {
  Badge,
  Card,
  DemoNotice,
  EmptyState,
  ErrorState,
  SafeImage,
  Spinner,
} from '../../components/ui.jsx';
import { extractErrorMessage, formatDate, getImageUrl } from '../../constants.js';

export default function WorkerTasksPage({ mode = 'active' }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/worker/tasks', { params: { view: mode } });
      setTasks(res.data.tasks || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const title = mode === 'history' ? 'Task History' : 'Assigned Tasks';
  const subtitle =
    mode === 'history'
      ? 'Completed and submitted cleanup jobs, including any prior admin review notes.'
      : 'Tasks awaiting acceptance, accepted, or currently in progress.';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">{title}</h1>
        <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
      </div>

      {tasks.some((t) => t.isDemo) && <DemoNotice />}

      {loading ? (
        <Spinner label="Loading tasks..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : tasks.length === 0 ? (
        <EmptyState
          title={mode === 'history' ? 'No completed history yet' : 'No active tasks'}
          description={
            mode === 'history'
              ? 'Submitted and verified tasks will be archived here.'
              : 'When an admin assigns complaints to you, they will appear in this queue.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tasks.map((t) => (
            <Link key={t.id} to={`/worker/tasks/${t.id}`} className="block">
              <Card padding="p-4" className="h-full hover:border-[#16A34A] transition-colors space-y-3">
                <div className="flex gap-3">
                  <SafeImage
                    src={getImageUrl(t.beforeImage)}
                    alt={t.code}
                    className="w-24 h-20 rounded-lg object-cover bg-slate-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#14532D]">
                        {t.code}
                      </span>
                      <span className="text-xs font-mono text-slate-500 tabular-nums">
                        Score {t.effectiveScore}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-0.5 truncate">
                      {t.category}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t.area} · Assigned {formatDate(t.assignedAt)}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <Badge type="priority" value={t.priorityLevel} />
                      <Badge type="status" value={t.status} />
                    </div>
                  </div>
                </div>

                {t.latestRejectionReason && (
                  <div className="text-xs text-red-900 bg-red-50 border border-red-200 rounded-lg p-2.5">
                    <strong>Returned for rework:</strong> {t.latestRejectionReason}
                  </div>
                )}

                {t.rejectionCount > 0 && !t.latestRejectionReason && (
                  <p className="text-xs text-amber-800">
                    Contains {t.rejectionCount} earlier rejected submission
                    {t.rejectionCount === 1 ? '' : 's'}.
                  </p>
                )}
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
