import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, CheckCircle2, Play, Upload } from 'lucide-react';
import api from '../../api/client.js';
import { ReadOnlyPinMap } from '../../components/Maps.jsx';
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
import { extractErrorMessage, formatDateTime, getImageUrl, STATUS_LABELS } from '../../constants.js';

export default function WorkerTaskDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [acting, setActing] = useState(false);

  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/worker/tasks/${id}`);
      setTask(res.data.task);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleStatusChange = async (nextStatus) => {
    setActing(true);
    try {
      await api.patch(`/worker/tasks/${id}/status`, { status: nextStatus });
      toast.success(nextStatus === 'ACCEPTED' ? 'Task accepted.' : 'Cleanup marked in progress.');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Only JPEG, PNG, or WebP images are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be 5 MB or smaller.');
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmitEvidence = async (e) => {
    e.preventDefault();
    if (!photo) {
      toast.error('Please attach an after-cleanup photo.');
      return;
    }
    if (note.trim().length < 5) {
      toast.error('Please include a brief completion note.');
      return;
    }
    setActing(true);
    try {
      const fd = new FormData();
      fd.append('photo', photo);
      fd.append('note', note.trim());
      await api.post(`/worker/tasks/${id}/evidence`, fd);
      setNote('');
      setPhoto(null);
      if (preview) URL.revokeObjectURL(preview);
      setPreview('');
      toast.success('Evidence submitted for admin verification.');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  if (loading) return <Spinner label="Loading task..." />;
  if (error || !task) return <ErrorState message={error || 'Task not found.'} onRetry={load} />;

  const [lng, lat] = task.location.coordinates;
  const latestRejected = [...(task.submissions || [])]
    .reverse()
    .find((s) => s.decision === 'REJECTED');

  return (
    <div className="space-y-6 max-w-4xl">
      <Link
        to="/worker/tasks"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Tasks
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-[#14532D] font-mono">
              {task.code}
            </h1>
            <Badge type="status" value={task.status} />
            <Badge type="priority" value={task.priorityLevel} />
            {task.isDemo && <DemoNotice compact />}
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {task.category} · {task.area} · Severity: <strong>{task.severity}</strong> · Priority{' '}
            <span className="font-mono tabular-nums">{task.effectiveScore}/100</span>
          </p>
        </div>
      </div>

      {/* Prominent rejection notice when returned */}
      {task.status === 'IN_PROGRESS' && latestRejected && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900 space-y-1">
          <p className="font-semibold">Previous submission was rejected by admin</p>
          <p>{latestRejected.rejectionReason}</p>
          <p className="text-xs text-red-700">
            Reviewed {formatDateTime(latestRejected.reviewedAt)}. Please address this and submit a
            new after-cleanup photo below.
          </p>
        </div>
      )}

      {/* Single Primary Action Card */}
      {task.status === 'ASSIGNED' && (
        <Card className="bg-[#F0FDF4] border-emerald-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#14532D]">
              Ready to take this assignment?
            </h2>
            <p className="text-xs text-slate-700 mt-0.5">
              Accept this task so operations knows you have received it.
            </p>
          </div>
          <Button size="lg" loading={acting} onClick={() => handleStatusChange('ACCEPTED')}>
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Accept Task
          </Button>
        </Card>
      )}

      {task.status === 'ACCEPTED' && (
        <Card className="bg-[#F0FDF4] border-emerald-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#14532D]">
              Start cleanup on site
            </h2>
            <p className="text-xs text-slate-700 mt-0.5">
              Mark this task in progress once you begin clearing the waste.
            </p>
          </div>
          <Button size="lg" loading={acting} onClick={() => handleStatusChange('IN_PROGRESS')}>
            <Play className="w-4 h-4" aria-hidden="true" />
            Start Cleanup
          </Button>
        </Card>
      )}

      {task.status === 'IN_PROGRESS' && (
        <Card className="space-y-4 border-emerald-200">
          <div>
            <h2 className="font-display text-base font-semibold text-[#14532D]">
              Submit Evidence
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Upload a clear after-cleanup photo and completion note for admin verification.
            </p>
          </div>

          <form onSubmit={handleSubmitEvidence} className="space-y-4">
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-5 cursor-pointer hover:border-[#16A34A] hover:bg-[#F0FDF4]/40">
              <Upload className="w-6 h-6 text-[#15803D] mb-1.5" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-700">
                {photo ? photo.name : 'Take or upload after-cleanup photo'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>

            {preview && (
              <img
                src={preview}
                alt="After-cleanup preview"
                className="w-full max-w-sm h-52 object-cover rounded-lg border border-slate-200"
              />
            )}

            <Textarea
              label="Completion note"
              required
              minLength={5}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Summarize what was cleared and confirm the site condition..."
            />

            <Button type="submit" size="lg" className="w-full sm:w-auto" loading={acting}>
              Submit Evidence
            </Button>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="p-0" className="overflow-hidden">
          <SafeImage
            src={getImageUrl(task.beforeImage)}
            alt={`Before photo for ${task.code}`}
            className="w-full h-64 object-cover bg-slate-100"
          />
          <div className="p-4 space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">Before Photo & Details</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{task.description}</p>
            <p className="text-xs text-slate-500">
              Assigned {formatDateTime(task.assignedAt)} · Location type: {task.locationType}
            </p>
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-900">Location Map</h2>
          <ReadOnlyPinMap lat={lat} lng={lng} label={`${task.code} — ${task.area}`} height="h-64" />
          <p className="text-xs font-mono text-slate-500 tabular-nums">
            {lat.toFixed(6)}, {lng.toFixed(6)}
          </p>
        </Card>
      </div>

      {task.submissions?.length > 0 && (
        <Card className="space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Submission History
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {task.submissions.map((sub) => (
              <div key={sub.id} className="border border-slate-200 rounded-lg overflow-hidden">
                <SafeImage
                  src={getImageUrl(sub.afterImage)}
                  alt="Submitted cleanup photo"
                  className="w-full h-44 object-cover bg-slate-100"
                />
                <div className="p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{sub.decision}</span>
                    <span className="text-slate-400">{formatDateTime(sub.submittedAt)}</span>
                  </div>
                  <p className="text-slate-600">{sub.note}</p>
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

      <Card>
        <h2 className="font-display text-base font-semibold text-slate-900 mb-3">Status Log</h2>
        <ol className="space-y-2.5">
          {task.statusHistory?.map((h, idx) => (
            <li key={idx} className="text-xs border-b border-slate-100 pb-2.5 last:border-0 last:pb-0 flex flex-wrap justify-between gap-1">
              <div>
                <strong className="text-slate-900">{STATUS_LABELS[h.to] || h.to}</strong>
                {h.note && <span className="text-slate-600"> — {h.note}</span>}
              </div>
              <span className="text-slate-400">{formatDateTime(h.at)}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
