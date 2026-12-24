import { Card } from '../components/ui.jsx';

export default function HelpPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
          Help & Support
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          How Saaf Karachi tracks, prioritizes, and verifies neighborhood waste complaints.
        </p>
      </div>

      <Card className="space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            How do I report a waste issue?
          </h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            Open <strong>Report</strong> from the sidebar, choose the waste category, severity,
            nearest location type (hospital, school, main road, residential, or general public),
            select the area, pin the exact street location on the map, and attach a clear JPEG,
            PNG, or WebP photo up to 5 MB. You will receive a reference code such as{' '}
            <span className="font-mono">SK-1001</span>.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-100">
          <h2 className="font-display text-base font-semibold text-slate-900">
            How is priority calculated?
          </h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            Scores range from 0 to 100 based on four transparent factors: severity (10–40 points),
            location type (8–25 points), full waiting days (0–20 points), and community support from
            other citizens (0–15 points). Scores refresh hourly and freeze once a complaint is
            verified.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-100">
          <h2 className="font-display text-base font-semibold text-slate-900">
            What happens if a similar report already exists?
          </h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            Saaf Karachi only suggests similar open reports within 100 meters in the same category
            from the past 14 days. It never blocks, merges, or deletes your report. You can support
            an existing report once to boost its priority.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-100">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Important privacy and service notice
          </h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            Uploaded photos are re-encoded to strip GPS metadata before storage. Your personal
            contact details are never shown to other citizens. Saaf Karachi is a demonstration web
            application and is not an official municipal service.
          </p>
        </div>
      </Card>
    </div>
  );
}
