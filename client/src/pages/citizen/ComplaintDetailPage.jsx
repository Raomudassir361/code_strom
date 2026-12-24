import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ThumbsUp } from 'lucide-react';
import api from '../../api/client.js';
import { ReadOnlyPinMap } from '../../components/Maps.jsx';
import { PriorityBreakdown } from '../../components/PriorityBreakdown.jsx';
import { useToast } from '../../components/Toast.jsx';
import {
  Badge,
  Button,
  Card,
  DemoNotice,
  ErrorState,
  SafeImage,
  Spinner,
  Textarea,
} from '../../components/ui.jsx';
import {
  extractErrorMessage,
  formatDateTime,
  getImageUrl,
  STATUS_LABELS,
} from '../../constants.js';

export default function CitizenComplaintDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/complaints/${id}`);
      setComplaint(res.data.complaint);
      setDescription(res.data.complaint.description);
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

  const handleSaveDescription = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/complaints/${id}`, { description });
      setComplaint((prev) => ({ ...prev, description }));
      setEditing(false);
      toast.success('Description updated.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSupport = async () => {
    try {
      if (complaint.hasSupported) {
        const res = await api.delete(`/complaints/${id}/support`);
        setComplaint((prev) => ({
          ...prev,
          hasSupported: false,
          supportCount: res.data.supportCount,
          priorityScore: res.data.priorityScore,
          effectiveScore: res.data.effectiveScore,
          priorityLevel: res.data.priorityLevel,
        }));
        toast.info('Support removed.');
      } else {
        const res = await api.post(`/complaints/${id}/support`);
        setComplaint((prev) => ({
          ...prev,
          hasSupported: true,
          supportCount: res.data.supportCount,
          priorityScore: res.data.priorityScore,
          effectiveScore: res.data.effectiveScore,
          priorityLevel: res.data.priorityLevel,
        }));
        toast.success('Support recorded.');
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) return <Spinner label="Loading complaint..." />;
  if (error || !complaint) return <ErrorState message={error || 'Not found.'} onRetry={load} />;

  const [lng, lat] = complaint.location.coordinates;

  return (
    <div className="space-y-6 max-w-5xl">
      <Link
        to="/citizen/complaints"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to My Complaints
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-[#14532D] font-mono">
              {complaint.code}
            </h1>
            <Badge type="status" value={complaint.status} />
            <Badge type="priority" value={complaint.priorityLevel} />
            {complaint.isDemo && <DemoNotice compact />}
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {complaint.category} · {complaint.area} · {complaint.locationType} · Severity:{' '}
            <strong>{complaint.severity}</strong>
          </p>
        </div>

        {complaint.canSupport && (
          <Button
            variant={complaint.hasSupported ? 'primary' : 'soft'}
            onClick={handleToggleSupport}
          >
            <ThumbsUp className="w-4 h-4" aria-hidden="true" />
            {complaint.hasSupported ? 'Supported' : 'Support this report'} ({complaint.supportCount})
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <Card padding="p-0" className="overflow-hidden">
            <SafeImage
              src={getImageUrl(complaint.beforeImage)}
              alt={`Before photo for ${complaint.code}`}
              className="w-full max-h-[380px] object-cover bg-slate-100"
            />
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900">Description</h2>
                {complaint.isOwner && complaint.status === 'PENDING' && !editing && (
                  <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                    Edit description
                  </Button>
                )}
              </div>

              {editing ? (
                <form onSubmit={handleSaveDescription} className="space-y-3">
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    minLength={10}
                    required
                  />
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" loading={saving}>Save</Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditing(false);
                        setDescription(complaint.description);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <p className="text-sm text-slate-700 leading-relaxed">{complaint.description}</p>
              )}
              <p className="text-xs text-slate-500">
                Reported {formatDateTime(complaint.createdAt)} · {complaint.supportCount} supporter
                {complaint.supportCount === 1 ? '' : 's'}
              </p>
            </div>
          </Card>

          <Card>
            <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
              Pinned Location
            </h2>
            <ReadOnlyPinMap lat={lat} lng={lng} label={`${complaint.code} — ${complaint.category}`} />
            <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
              {lat.toFixed(6)}, {lng.toFixed(6)}
            </p>
          </Card>

          {complaint.submissions?.length > 0 && (
            <Card className="space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Cleanup Evidence
              </h2>
              {complaint.submissions.map((sub) => (
                <div key={sub.id} className="border border-slate-200 rounded-lg overflow-hidden">
                  <SafeImage
                    src={getImageUrl(sub.afterImage)}
                    alt="After-cleanup submission"
                    className="w-full max-h-64 object-cover bg-slate-100"
                  />
                  <div className="p-4 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        Submitted {formatDateTime(sub.submittedAt)}
                      </span>
                      <span className="font-medium text-slate-700">{sub.decision}</span>
                    </div>
                    <p className="text-slate-600">{sub.note}</p>
                    {sub.rejectionReason && (
                      <p className="text-red-700 mt-1">
                        Rejection reason: {sub.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
              Priority Score Breakdown
            </h2>
            <PriorityBreakdown
              priorityScore={complaint.priorityScore}
              effectiveScore={complaint.effectiveScore}
              priorityLevel={complaint.priorityLevel}
              breakdown={complaint.priorityBreakdown}
              override={complaint.override}
            />
          </Card>

          <Card>
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
              Status Timeline
            </h2>
            <ol className="space-y-3">
              {complaint.statusHistory?.map((h, idx) => (
                <li key={idx} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-slate-900">{STATUS_LABELS[h.to] || h.to}</strong>
                    <span className="text-slate-400">{formatDateTime(h.at)}</span>
                  </div>
                  <p className="text-slate-500 mt-0.5">{h.actorName}</p>
                  {h.note && <p className="text-slate-700 mt-1">{h.note}</p>}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
