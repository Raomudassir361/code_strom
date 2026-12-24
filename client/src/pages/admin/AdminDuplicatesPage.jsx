import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/client.js';
import { useToast } from '../../components/Toast.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  SafeImage,
  Spinner,
} from '../../components/ui.jsx';
import { extractErrorMessage, formatDate, getImageUrl } from '../../constants.js';

export default function AdminDuplicatesPage() {
  const toast = useToast();
  const [pairs, setPairs] = useState([]);
  const [notes, setNotes] = useState({});
  const [acting, setActing] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/duplicates');
      setPairs(res.data.duplicates || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleReview = async (pair, decision) => {
    const key = `${pair.complaintId}:${pair.matchId}`;
    setActing(key);
    try {
      await api.patch(`/duplicates/${pair.complaintId}/${pair.matchId}`, {
        decision,
        note: (notes[key] || '').trim(),
      });
      toast.success(
        decision === 'CONFIRMED' ? 'Marked as confirmed duplicate.' : 'Dismissed as not a duplicate.'
      );
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActing('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
          Duplicate Review
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Side-by-side review of flagged reports within 100 m and 14 days in the same category.
          Reports are never deleted or merged automatically.
        </p>
      </div>

      {loading ? (
        <Spinner label="Loading duplicate suggestions..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : pairs.length === 0 ? (
        <EmptyState
          title="No flagged duplicate pairs"
          description="When a new report is filed within 100 m of a similar open complaint, it appears here for review."
        />
      ) : (
        <div className="space-y-5">
          {pairs.map((pair) => {
            const key = `${pair.complaintId}:${pair.matchId}`;
            return (
              <Card key={key} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge type="review" value={pair.reviewStatus} />
                    <span className="text-xs text-slate-600">
                      Approx. <strong>{pair.distanceMeters} m</strong> apart
                    </span>
                  </div>
                  {pair.reviewedByName && (
                    <span className="text-xs text-slate-500">
                      Reviewed by {pair.reviewedByName}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[pair.report, pair.matched].map((item, idx) =>
                    item ? (
                      <div key={item.id} className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50/40">
                        <SafeImage
                          src={getImageUrl(item.beforeImage)}
                          alt={item.code}
                          className="w-full h-44 object-cover bg-slate-100"
                        />
                        <div className="p-3 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              to={`/admin/complaints/${item.id}`}
                              className="font-mono text-sm font-semibold text-[#14532D] hover:underline"
                            >
                              {item.code} ({idx === 0 ? 'Newer' : 'Existing'})
                            </Link>
                            <Badge type="status" value={item.status} />
                          </div>
                          <p className="text-xs text-slate-700 font-medium">
                            {item.category} · {item.area} · {formatDate(item.createdAt)}
                          </p>
                          <p className="text-xs text-slate-600">{item.description}</p>
                        </div>
                      </div>
                    ) : null
                  )}
                </div>

                <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-slate-100">
                  <div className="flex-1 min-w-[200px]">
                    <Input
                      label="Review note (optional)"
                      placeholder="Add context for your decision..."
                      value={notes[key] ?? pair.reviewNote ?? ''}
                      onChange={(e) => setNotes((p) => ({ ...p, [key]: e.target.value }))}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      loading={acting === key}
                      onClick={() => handleReview(pair, 'CONFIRMED')}
                    >
                      Confirm Duplicate
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={acting === key}
                      onClick={() => handleReview(pair, 'DISMISSED')}
                    >
                      Not a Duplicate
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
