import { Badge } from './ui.jsx';

export function PriorityBreakdown({
  priorityScore = 0,
  effectiveScore = 0,
  priorityLevel = 'Low',
  breakdown = {},
  override = null,
}) {
  const bars = [
    { label: 'Severity', value: breakdown.severity || 0, max: 40 },
    { label: 'Location type', value: breakdown.location || 0, max: 25 },
    {
      label: `Waiting (${breakdown.waitingDays ?? 0}d)`,
      value: breakdown.waiting || 0,
      max: 20,
    },
    {
      label: `Support (${breakdown.supportCount ?? 0})`,
      value: breakdown.support || 0,
      max: 15,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-slate-500">Effective Priority Score</p>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              {effectiveScore}
            </span>
            <span className="text-sm text-slate-500">/ 100</span>
            <Badge type="priority" value={priorityLevel} className="ml-1" />
          </div>
        </div>
        {override && (
          <div className="text-right text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            <p className="font-medium">Admin override active</p>
            <p className="text-amber-800">
              Original calculated score: <strong className="tabular-nums">{priorityScore}</strong>
            </p>
          </div>
        )}
      </div>

      <div className="space-y-3 pt-2 border-t border-slate-100">
        {bars.map((bar) => {
          const pct = Math.min(100, Math.round((bar.value / bar.max) * 100));
          return (
            <div key={bar.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 font-medium">{bar.label}</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {bar.value} / {bar.max}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#15803D] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {breakdown.explanation && (
        <p className="text-xs text-slate-600 leading-relaxed bg-[#F8FAFC] border border-slate-200 rounded-lg p-3">
          {breakdown.explanation}
        </p>
      )}
    </div>
  );
}
