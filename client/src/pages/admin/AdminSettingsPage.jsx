import { useEffect, useState } from 'react';
import api from '../../api/client.js';
import { Card, ErrorState, Spinner } from '../../components/ui.jsx';
import { extractErrorMessage } from '../../constants.js';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/settings');
      setSettings(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Spinner label="Loading algorithm settings..." />;
  if (error || !settings) return <ErrorState message={error || 'Unable to load settings.'} onRetry={load} />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
          Settings & Algorithm Values
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Read-only configuration sourced directly from <span className="font-mono">GET /api/settings</span>.
        </p>
      </div>

      <Card className="space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">
          1. Priority Score Formula (max {settings.priority.maxScore})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <p className="font-semibold text-slate-900 mb-1.5">Severity Points</p>
            {Object.entries(settings.priority.severityPoints).map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <span>{k}</span>
                <span className="font-mono tabular-nums font-medium">{v}</span>
              </div>
            ))}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <p className="font-semibold text-slate-900 mb-1.5">Location Type Points</p>
            {Object.entries(settings.priority.locationPoints).map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <span>{k}</span>
                <span className="font-mono tabular-nums font-medium">{v}</span>
              </div>
            ))}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <p className="font-semibold text-slate-900 mb-1.5">Waiting Days Brackets</p>
            {settings.priority.waitingBrackets.map((b) => (
              <div key={b.label} className="flex justify-between">
                <span>{b.label}</span>
                <span className="font-mono tabular-nums font-medium">{b.points}</span>
              </div>
            ))}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <p className="font-semibold text-slate-900 mb-1.5">Support Brackets</p>
            {settings.priority.supportBrackets.map((b) => (
              <div key={b.label} className="flex justify-between">
                <span>{b.label}</span>
                <span className="font-mono tabular-nums font-medium">{b.points}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-600">
          Priority levels: Critical ≥ 75 · High 50–74 · Medium 25–49 · Low &lt; 25. Frozen on VERIFIED.
        </p>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="space-y-2 text-xs text-slate-700">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
            2. Duplicate Detection
          </h2>
          <p>Max radius: <strong className="font-mono">{settings.duplicates.maxDistanceMeters} m</strong></p>
          <p>Age window: <strong className="font-mono">{settings.duplicates.maxAgeDays} days</strong></p>
          <p>Max suggestions: <strong className="font-mono">{settings.duplicates.maxResults}</strong></p>
          <p className="text-slate-500 pt-1">Suggest-only. Same category, unresolved complaints.</p>
        </Card>

        <Card className="space-y-2 text-xs text-slate-700">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
            3. Hotspot Clustering
          </h2>
          <p>Grid cell size: <strong className="font-mono">{settings.hotspots.cellSizeDegrees}°</strong></p>
          <p>Lookback window: <strong className="font-mono">{settings.hotspots.lookbackDays} days + unresolved</strong></p>
          <p>Minimum reports: <strong className="font-mono">{settings.hotspots.minComplaints}</strong></p>
          <p>Thresholds: High ≥ <strong className="font-mono">{settings.hotspots.levels.highMin}</strong>, Medium ≥ <strong className="font-mono">{settings.hotspots.levels.mediumMin}</strong></p>
        </Card>

        <Card className="space-y-2 text-xs text-slate-700 md:col-span-2">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
            4. Worker Recommendation & Uploads
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <p>Distance weight: <strong className="font-mono">{settings.workerRecommendation.weights.distance * 100}%</strong> (cap {settings.workerRecommendation.maxDistanceKm} km)</p>
              <p>Workload weight: <strong className="font-mono">{settings.workerRecommendation.weights.workload * 100}%</strong> (cap {settings.workerRecommendation.maxActiveTasks} tasks)</p>
              <p>Same-area weight: <strong className="font-mono">{settings.workerRecommendation.weights.sameArea * 100}%</strong></p>
            </div>
            <div className="space-y-1">
              <p>Max upload size: <strong className="font-mono">{Math.round(settings.images.maxSizeBytes / (1024 * 1024))} MB</strong></p>
              <p>Resized max dimension: <strong className="font-mono">{settings.images.maxDimensionPx} px JPEG</strong></p>
              <p>Allowed formats: <strong className="font-mono">{settings.images.allowedMimeTypes.join(', ')}</strong></p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
