import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Check, X } from 'lucide-react';
import api from '../../api/client.js';
import { useToast } from '../../components/Toast.jsx';
import {
  Badge,
  Button,
  Card,
  DemoNotice,
  EmptyState,
  ErrorState,
  Modal,
  SafeImage,
  Spinner,
  Textarea,
} from '../../components/ui.jsx';
import { extractErrorMessage, formatDateTime, getImageUrl } from '../../constants.js';

export default function AdminVerificationPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actingId, setActingId] = useState('');

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/verifications');
      setItems(res.data.verifications || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleApprove = async (item) => {
    setActingId(item.id);
    try {
      await api.post(`/verifications/${item.id}/approve`, {});
      toast.success(`${item.code} approved and verified.`);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActingId('');
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 5) {
      toast.error('Please enter a rejection reason (at least 5 characters).');
      return;
    }
    setActingId(rejectTarget.id);
    try {
      await api.post(`/verifications/${rejectTarget.id}/reject`, {
        reason: rejectReason.trim(),
      });
      toast.info(`${rejectTarget.code} returned to worker for rework.`);
      setItems((prev) => prev.filter((x) => x.id !== rejectTarget.id));
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActingId('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
          Verification Queue
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Compare before and after evidence photos. Rejecting returns the task to IN_PROGRESS with
          your mandatory reason preserved in history.
        </p>
      </div>

      {items.some((i) => i.isDemo) && <DemoNotice />}

      {loading ? (
        <Spinner label="Loading pending verifications..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Verification queue is clear"
          description="Submitted worker cleanups will appear here for side-by-side photo approval."
        />
      ) : (
        <div className="space-y-6">
          {items.map((item) => (
            <Card key={item.id} className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/admin/complaints/${item.id}`}
                      className="font-mono text-lg font-bold text-[#14532D] hover:underline"
                    >
                      {item.code}
                    </Link>
                    <Badge type="priority" value={item.priorityLevel} />
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      Score {item.effectiveScore}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 mt-0.5">
                    {item.category} · {item.area} · Worker:{' '}
                    <strong>{item.worker?.fullName || 'Unknown'}</strong>
                  </p>
                  {item.previousRejections > 0 && (
                    <p className="text-xs text-amber-800 mt-1">
                      Re-submitted after {item.previousRejections} prior rejection
                      {item.previousRejections === 1 ? '' : 's'}.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    loading={actingId === item.id}
                    onClick={() => handleApprove(item)}
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Approve
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={actingId === item.id}
                    onClick={() => {
                      setRejectTarget(item);
                      setRejectReason('');
                    }}
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    Reject
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <figure className="border border-slate-200 rounded-lg overflow-hidden">
                  <SafeImage
                    src={getImageUrl(item.beforeImage)}
                    alt={`Before photo for ${item.code}`}
                    className="w-full h-60 object-cover bg-slate-100"
                  />
                  <figcaption className="px-3 py-2 text-xs bg-slate-50 border-t border-slate-200 text-slate-700">
                    <strong>Before report</strong> — {item.description}
                  </figcaption>
                </figure>

                <figure className="border border-emerald-200 rounded-lg overflow-hidden">
                  <SafeImage
                    src={getImageUrl(item.latestSubmission?.afterImage)}
                    alt={`After cleanup photo for ${item.code}`}
                    className="w-full h-60 object-cover bg-slate-100"
                  />
                  <figcaption className="px-3 py-2 text-xs bg-[#F0FDF4] border-t border-emerald-200 text-[#14532D]">
                    <strong>After cleanup</strong> ({formatDateTime(item.latestSubmission?.submittedAt)}) —{' '}
                    {item.latestSubmission?.note}
                  </figcaption>
                </figure>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject Cleanup — ${rejectTarget?.code || ''}`}
      >
        <form onSubmit={handleReject} className="space-y-4">
          <p className="text-sm text-slate-600">
            Explain what needs to be corrected. The task will return to the assigned worker in
            IN_PROGRESS status and this submission remains in history.
          </p>
          <Textarea
            label="Rejection reason"
            required
            minLength={5}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Example: Waste bags still remain along the corner wall; please re-clean and upload a wider photo."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={actingId === rejectTarget?.id}>
              Reject & Return Task
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
