import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, UserPlus } from 'lucide-react';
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
  Input,
  Modal,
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

export default function AdminComplaintDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Override state
  const [overrideScore, setOverrideScore] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);

  // Assign modal state
  const [assignOpen, setAssignOpen] = useState(false);
  const [recs, setRecs] = useState([]);
  const [recsLoading, setRecsLoading] = useState(false);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [assigning, setAssigning] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/complaints/${id}`);
      setComplaint(res.data.complaint);
      setOverrideScore(String(res.data.complaint.effectiveScore ?? ''));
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

  const openAssignModal = async () => {
    setAssignOpen(true);
    setRecsLoading(true);
    setAssignNote('');
    try {
      const res = await api.get(`/assignments/recommendations/${id}`);
      const list = res.data.recommendations || [];
      setRecs(list);
      const currentWorkerId = complaint?.assignedWorker?.id;
      const defaultPick = list.find((w) => w.workerId !== currentWorkerId) || list[0];
      setSelectedWorkerId(defaultPick?.workerId || '');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRecsLoading(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedWorkerId) {
      toast.error('Please select a worker.');
      return;
    }
    const isReassign = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(complaint.status);
    if (isReassign && !assignNote.trim()) {
      toast.error('A note is required when reassigning a complaint.');
      return;
    }
    setAssigning(true);
    try {
      await api.post('/assignments', {
        complaintId: id,
        workerId: selectedWorkerId,
        note: assignNote.trim(),
      });
      toast.success(isReassign ? 'Complaint reassigned.' : 'Worker assigned.');
      setAssignOpen(false);
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  const handleOverride = async (e) => {
    e.preventDefault();
    if (overrideReason.trim().length < 5) {
      toast.error('Please enter a reason (at least 5 characters).');
      return;
    }
    setSavingOverride(true);
    try {
      await api.patch(`/priority/${id}/override`, {
        score: Number(overrideScore),
        reason: overrideReason.trim(),
      });
      setOverrideReason('');
      toast.success('Priority override saved. Original calculated score preserved.');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSavingOverride(false);
    }
  };

  if (loading) return <Spinner label="Loading complaint..." />;
  if (error || !complaint) return <ErrorState message={error || 'Not found.'} onRetry={load} />;

  const [lng, lat] = complaint.location.coordinates;
  const canAssign = ['PENDING', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(complaint.status);
  const isReassign = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(complaint.status);

  return (
    <div className="space-y-6 max-w-6xl">
      <Link
        to="/admin/complaints"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Complaints Queue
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
            {complaint.category} · {complaint.area} · {complaint.locationType} · Citizen Ref:{' '}
            <span className="font-mono">{complaint.citizenReference}</span>
          </p>
          {complaint.assignedWorker && (
            <p className="text-xs text-slate-600 mt-1">
              Assigned worker: <strong>{complaint.assignedWorker.fullName}</strong> (
              {formatDateTime(complaint.assignedAt)})
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canAssign && (
            <Button onClick={openAssignModal}>
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              {isReassign ? 'Reassign Worker' : 'Assign Worker'}
            </Button>
          )}
          {complaint.status === 'SUBMITTED_FOR_VERIFICATION' && (
            <Link to="/admin/verification">
              <Button variant="soft">Open Verification Queue</Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <Card padding="p-0" className="overflow-hidden">
            <SafeImage
              src={getImageUrl(complaint.beforeImage)}
              alt={`Before photo for ${complaint.code}`}
              className="w-full max-h-96 object-cover bg-slate-100"
            />
            <div className="p-5 space-y-2">
              <h2 className="font-display text-base font-semibold text-slate-900">Description</h2>
              <p className="text-sm text-slate-700 leading-relaxed">{complaint.description}</p>
              <p className="text-xs text-slate-500">
                Severity: <strong>{complaint.severity}</strong> · Reported{' '}
                {formatDateTime(complaint.createdAt)} · {complaint.supportCount} supporter
                {complaint.supportCount === 1 ? '' : 's'}
              </p>
            </div>
          </Card>

          <Card>
            <h2 className="font-display text-base font-semibold text-slate-900 mb-3">Map Location</h2>
            <ReadOnlyPinMap lat={lat} lng={lng} label={`${complaint.code} — ${complaint.area}`} />
            <p className="text-xs font-mono text-slate-500 mt-2 tabular-nums">
              {lat.toFixed(6)}, {lng.toFixed(6)}
            </p>
          </Card>

          {complaint.duplicateReferences?.length > 0 && (
            <Card className="space-y-3 border-amber-200 bg-amber-50/30">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-amber-950">
                  Flagged Duplicate Suggestions ({complaint.duplicateReferences.length})
                </h2>
                <Link to="/admin/duplicates" className="text-xs font-medium text-[#15803D] hover:underline">
                  Review in Duplicates
                </Link>
              </div>
              <div className="space-y-2">
                {complaint.duplicateReferences.map((ref) => (
                  <div
                    key={ref.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-white border border-amber-200 rounded-lg p-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#14532D]">{ref.matchedCode}</span>
                      <span className="text-slate-600"> · Approx. {ref.distanceMeters} m away</span>
                    </div>
                    <Badge type="review" value={ref.reviewStatus} />
                  </div>
                ))}
              </div>
            </Card>
          )}

          {complaint.submissions?.length > 0 && (
            <Card className="space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Verification Submissions ({complaint.submissions.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {complaint.submissions.map((sub) => (
                  <div key={sub.id} className="border border-slate-200 rounded-lg overflow-hidden">
                    <SafeImage
                      src={getImageUrl(sub.afterImage)}
                      alt="After photo submission"
                      className="w-full h-44 object-cover bg-slate-100"
                    />
                    <div className="p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <strong className="text-slate-900">{sub.decision}</strong>
                        <span className="text-slate-400">{formatDateTime(sub.submittedAt)}</span>
                      </div>
                      <p className="text-slate-600">Worker: {sub.workerName}</p>
                      <p className="text-slate-700">{sub.note}</p>
                      {sub.rejectionReason && (
                        <p className="text-red-700">
                          <strong>Rejection:</strong> {sub.rejectionReason}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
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

          {complaint.status !== 'VERIFIED' && (
            <Card>
              <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                Override Priority Score
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                The original calculated score ({complaint.priorityScore}) is always preserved.
              </p>
              <form onSubmit={handleOverride} className="space-y-3">
                <Input
                  label="New effective score (0–100)"
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={overrideScore}
                  onChange={(e) => setOverrideScore(e.target.value)}
                />
                <Textarea
                  label="Mandatory reason"
                  rows={3}
                  required
                  minLength={5}
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Explain why priority is being raised or lowered..."
                />
                <Button type="submit" variant="secondary" loading={savingOverride}>
                  Save Override
                </Button>
              </form>

              {complaint.overrideHistory?.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-medium text-slate-700">Override history</p>
                  {complaint.overrideHistory.map((o, idx) => (
                    <div key={idx} className="text-xs text-slate-600 bg-slate-50 rounded p-2">
                      <strong>Score {o.score}</strong> by {o.adminName} · {formatDateTime(o.at)}
                      <p className="mt-0.5">{o.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          <Card>
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
              Status History
            </h2>
            <ol className="space-y-3">
              {complaint.statusHistory?.map((h, idx) => (
                <li key={idx} className="text-xs border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-slate-900">{STATUS_LABELS[h.to] || h.to}</strong>
                    <span className="text-slate-400">{formatDateTime(h.at)}</span>
                  </div>
                  <p className="text-slate-500 mt-0.5">
                    {h.actorName} ({h.actorRole})
                  </p>
                  {h.note && <p className="text-slate-700 mt-1">{h.note}</p>}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      {/* Assign / Reassign Modal */}
      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={isReassign ? `Reassign ${complaint.code}` : `Assign Worker — ${complaint.code}`}
        maxWidth="max-w-2xl"
      >
        {recsLoading ? (
          <Spinner label="Ranking eligible workers..." />
        ) : recs.length === 0 ? (
          <p className="text-sm text-slate-600 py-4">
            No active, non-offline workers are available to assign right now. Activate a worker or
            update availability in Workers management.
          </p>
        ) : (
          <form onSubmit={handleAssign} className="space-y-4">
            <p className="text-xs text-slate-500">
              Workers are ranked by approximate distance from base location, active task load, and
              area match. AVAILABLE workers sort before BUSY.
            </p>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {recs.map((w) => {
                const isCurrent = complaint.assignedWorker?.id === w.workerId;
                return (
                  <label
                    key={w.workerId}
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedWorkerId === w.workerId
                        ? 'border-[#15803D] bg-[#F0FDF4]'
                        : 'border-slate-200 hover:bg-slate-50'
                    } ${isCurrent ? 'opacity-60' : ''}`}
                  >
                    <input
                      type="radio"
                      name="worker"
                      value={w.workerId}
                      disabled={isCurrent}
                      checked={selectedWorkerId === w.workerId}
                      onChange={() => setSelectedWorkerId(w.workerId)}
                      className="mt-1 accent-[#15803D]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{w.fullName}</span>
                        {w.recommended && !isCurrent && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#14532D] text-white">
                            Recommended
                          </span>
                        )}
                        {isCurrent && (
                          <span className="text-[11px] font-medium text-slate-500">
                            (Currently assigned)
                          </span>
                        )}
                        <Badge type="availability" value={w.availability} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Area: <strong>{w.assignedArea}</strong> · Approx. distance:{' '}
                        <strong>{w.approximateDistanceKm} km</strong> · Active tasks:{' '}
                        <strong className="tabular-nums">{w.activeTasks}</strong> · Fit score:{' '}
                        <strong className="font-mono tabular-nums">{w.score}</strong>
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <Textarea
              label={isReassign ? 'Reassignment note (required)' : 'Assignment note (optional)'}
              required={isReassign}
              rows={2}
              value={assignNote}
              onChange={(e) => setAssignNote(e.target.value)}
              placeholder={
                isReassign
                  ? 'Reason for transferring this task to another worker...'
                  : 'Optional instructions for the field worker...'
              }
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setAssignOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={assigning}>
                {isReassign ? 'Confirm Reassignment' : 'Confirm Assignment'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
