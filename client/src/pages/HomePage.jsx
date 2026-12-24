import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
} from 'lucide-react';
import api from '../api/client.js';
import { getHomePathForRole, useAuth } from '../auth/AuthContext.jsx';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider.jsx';
import { BrandMark } from '../components/BrandMark.jsx';
import { Badge, Button, SafeImage } from '../components/ui.jsx';

const HERO_IMAGE = '/src/assets/images/karachi_hero_civic_1798150462022.jpg';
const BEFORE_IMAGE = '/src/assets/images/civic_overflowing_before_1798150461849.jpg';
const AFTER_IMAGE = '/src/assets/images/civic_cleanup_after_1798150461258.jpg';

const STEPS = [
  {
    num: '01',
    title: 'Report it',
    desc: 'Upload a photo, drop a map pin in Karachi, choose a waste category, and receive a tracked code like SK-1001.',
  },
  {
    num: '02',
    title: 'Prioritize it',
    desc: 'A transparent 0–100 score weighs severity, proximity to hospitals or schools, waiting days, and community support.',
  },
  {
    num: '03',
    title: 'Assign it',
    desc: 'Admins review flagged duplicates, adjust priority with a logged reason, and dispatch the closest available worker.',
  },
  {
    num: '04',
    title: 'Verify it',
    desc: 'Field crews upload after-cleanup photos. Work closes only after an admin compares evidence and approves.',
  },
];

const SEVERITY_PTS = { Low: 10, Medium: 20, High: 30, Critical: 40 };
const LOCATION_PTS = {
  Hospital: 25,
  School: 23,
  'Main Road': 18,
  Residential: 14,
  'General Public': 8,
};
const WAITING_OPTS = [
  { label: 'Today', pts: 0 },
  { label: '1 day', pts: 5 },
  { label: '2–3 days', pts: 10 },
  { label: '4–6 days', pts: 15 },
  { label: '7+ days', pts: 20 },
];
const SUPPORT_OPTS = [
  { label: '0', pts: 0 },
  { label: '1–2', pts: 5 },
  { label: '3–5', pts: 10 },
  { label: '6+', pts: 15 },
];

const SPECS = [
  { value: '8 Zones', label: 'Karachi areas covered from Clifton to Orangi' },
  { value: '0–100', label: 'Formula-based priority scoring frozen on verification' },
  { value: '100 m', label: 'Suggest-only duplicate detection over 14 days' },
  { value: '5 MB', label: 'EXIF-stripped JPEG storage inside MongoDB' },
];

export default function HomePage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState('');
  const [showSetup, setShowSetup] = useState(false);

  // Interactive priority preview (mirrors exact server/config/constants.js formula)
  const [sev, setSev] = useState('High');
  const [loc, setLoc] = useState('School');
  const [waitIdx, setWaitIdx] = useState(2);
  const [supIdx, setSupIdx] = useState(1);

  const preview = useMemo(() => {
    const s = SEVERITY_PTS[sev];
    const l = LOCATION_PTS[loc];
    const w = WAITING_OPTS[waitIdx].pts;
    const p = SUPPORT_OPTS[supIdx].pts;
    const total = Math.min(100, s + l + w + p);
    const level = total >= 75 ? 'Critical' : total >= 50 ? 'High' : total >= 25 ? 'Medium' : 'Low';
    return { s, l, w, p, total, level };
  }, [sev, loc, waitIdx, supIdx]);

  useEffect(() => {
    let active = true;
    api
      .get('/health')
      .then((res) => {
        if (active) setHealth(res.data);
      })
      .catch(() => {
        if (active) setHealthError('Unable to reach backend health endpoint.');
      });
    return () => {
      active = false;
    };
  }, []);

  const primaryHref = user ? getHomePathForRole(user.role) : '/register';
  const primaryLabel = user ? 'Open Dashboard' : 'Report Waste';

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#0F172A] flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#E2E8E5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
          >
            <BrandMark className="w-8 h-8" />
            <span className="font-display text-lg font-bold tracking-tight text-[#14532D]">
              Saaf Karachi
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#how-it-works"
              className="hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0"
            >
              How it works
            </a>
            <a
              href="#priority-model"
              className="hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0"
            >
              Priority model
            </a>
            <a
              href="#verification"
              className="hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0"
            >
              Verification
            </a>
            <Link
              to="/login"
              className="hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0"
            >
              Sign in
            </Link>
          </nav>

          <Link to={primaryHref} className="shrink-0">
            <Button size="sm">{primaryLabel}</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section className="surface-hero-grid border-b border-[#E2E8E5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-semibold text-[#15803D] mb-4 tracking-tight">
                  Civic waste reporting and cleanup verification
                </p>
                <h1
                  className="font-display font-bold text-[#14532D] tracking-tight leading-[1.06]"
                  style={{ fontSize: 'clamp(2.3rem, 4.4vw, 3.75rem)', textWrap: 'balance' }}
                >
                  Report it. Prioritize it. Assign it. Verify it.
                </h1>
                <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
                  Connect residents, operations teams, and field crews across Karachi with
                  formula-based urgency scoring, map-pin duplicate hints, hotspot clustering, and
                  side-by-side photo verification.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link to={primaryHref}>
                    <Button size="lg">
                      {primaryLabel}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </Link>
                  <Link to="/login">
                    <Button variant="secondary" size="lg">
                      Sign in
                    </Button>
                  </Link>
                </div>

                <p className="mt-6 text-xs text-slate-500">
                  Independent community operations demonstration — not an official municipal service.
                </p>
              </div>

              <div className="lg:col-span-6">
                <div className="relative rounded-3xl overflow-hidden border border-[#DCE4DF] bg-slate-100 h-72 sm:h-96 lg:h-full lg:min-h-[420px] shadow-[0_24px_48px_-24px_rgba(20,83,45,0.35)]">
                  <SafeImage
                    src={HERO_IMAGE}
                    alt="Clean sunlit tree-lined boulevard in Karachi during morning light"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0E3B20]/85 via-[#0E3B20]/35 to-transparent p-6 text-white">
                    <p className="text-xs font-medium text-emerald-100">
                      Karachi civic focus
                    </p>
                    <p className="font-display text-lg font-semibold mt-0.5 leading-snug">
                      Cleaner streets backed by transparent records and photo proof
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-width Specification Strip below Hero */}
            <div className="mt-10 lg:mt-14 grid grid-cols-2 lg:grid-cols-4 gap-4">
              {SPECS.map((item) => (
                <div
                  key={item.value}
                  className="bg-white/95 border border-[#E2E8E5] rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <p className="font-display text-2xl font-bold text-[#14532D] tabular-nums tracking-tight">
                    {item.value}
                  </p>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Four Steps */}
        <section id="how-it-works" className="bg-white py-16 lg:py-20 border-b border-[#E2E8E5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14532D] tracking-tight">
                Four clear steps from street report to verified cleanup
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600">
                Every status transition is validated server-side and recorded permanently so no
                ticket closes without evidence.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {STEPS.map((step) => (
                <div
                  key={step.num}
                  className="group p-6 rounded-2xl bg-[#F6F8F7] border border-[#E2E8E5] hover:bg-[#F0FDF4]/70 hover:border-emerald-200 transition-colors flex flex-col gap-3"
                >
                  <span className="font-mono text-sm font-semibold text-[#15803D] tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Priority Formula Explorer */}
        <section id="priority-model" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-sm font-semibold text-[#15803D]">Transparent scoring</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14532D] tracking-tight">
                Try the live priority formula
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Instead of guessing which street gets cleaned first, Saaf Karachi ranks every
                report from 0 to 100 using four explainable factors. Admins may override a score
                with a mandatory reason while keeping the original value intact.
              </p>
              <div className="pt-3 space-y-2 text-xs text-slate-600">
                <p><strong>Critical:</strong> 75 – 100 points</p>
                <p><strong>High:</strong> 50 – 74 points</p>
                <p><strong>Medium:</strong> 25 – 49 points</p>
                <p><strong>Low:</strong> 0 – 24 points</p>
              </div>
            </div>

            <div className="lg:col-span-7 surface-card rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <p className="text-xs font-medium text-slate-500">Calculated Priority Score</p>
                  <div className="flex items-baseline gap-2.5 mt-1">
                    <span className="font-display text-4xl font-bold text-[#14532D] tabular-nums">
                      {preview.total}
                    </span>
                    <span className="text-sm text-slate-400">/ 100</span>
                    <Badge type="priority" value={preview.level} />
                  </div>
                </div>

                <div className="w-full sm:w-48 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      preview.level === 'Critical'
                        ? 'bg-[#DC2626]'
                        : preview.level === 'High'
                        ? 'bg-[#EA580C]'
                        : preview.level === 'Medium'
                        ? 'bg-[#D97706]'
                        : 'bg-[#15803D]'
                    }`}
                    style={{ width: `${preview.total}%` }}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2">
                    Severity <span className="font-mono text-slate-500 font-normal">({preview.s} / 40)</span>
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.keys(SEVERITY_PTS).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSev(k)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          sev === k
                            ? 'bg-[#14532D] text-white border-[#14532D]'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2">
                    Nearest location type <span className="font-mono text-slate-500 font-normal">({preview.l} / 25)</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {Object.keys(LOCATION_PTS).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setLoc(k)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          loc === k
                            ? 'bg-[#14532D] text-white border-[#14532D]'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-700 mb-2">
                      Waiting time <span className="font-mono text-slate-500 font-normal">({preview.w} / 20)</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {WAITING_OPTS.map((opt, idx) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setWaitIdx(idx)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            waitIdx === idx
                              ? 'bg-[#15803D] text-white border-[#15803D]'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700 mb-2">
                      Citizen supports <span className="font-mono text-slate-500 font-normal">({preview.p} / 15)</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SUPPORT_OPTS.map((opt, idx) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setSupIdx(idx)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            supIdx === idx
                              ? 'bg-[#15803D] text-white border-[#15803D]'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Before / After Verification Section */}
        <section id="verification" className="bg-white border-y border-[#E2E8E5] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-sm font-semibold text-[#15803D]">Photo verification</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14532D] tracking-tight">
                  Slide to inspect before and after evidence
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Field workers cannot close complaints on their own. Each completion submits a
                  fresh photo stripped of EXIF GPS data. Admins compare both frames side by side
                  and either verify the ticket or return it for rework with a mandatory reason.
                </p>
                <div className="pt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500">
                  <span>Append-only history</span>
                  <span aria-hidden="true">·</span>
                  <span>Mandatory rejection notes</span>
                  <span aria-hidden="true">·</span>
                  <span>Atomic updates</span>
                </div>
              </div>

              <div className="lg:col-span-7">
                <BeforeAfterSlider
                  beforeSrc={BEFORE_IMAGE}
                  afterSrc={AFTER_IMAGE}
                  beforeAlt="Illustrative overflowing roadside waste spot before cleanup"
                  afterAlt="Illustrative clean swept urban street corner after cleanup"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Role Entry Cards */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="rounded-3xl bg-gradient-to-br from-[#14532D] to-[#0E3B20] text-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-lg">
            <div className="max-w-xl space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Ready to report or manage waste operations?
              </h2>
              <p className="text-sm sm:text-base text-emerald-100/85">
                Citizens register publicly in seconds. Admin and worker accounts sign in through
                the same secure login portal.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link to={primaryHref}>
                <Button className="bg-white text-[#14532D] hover:bg-emerald-50" size="lg">
                  {primaryLabel}
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  variant="ghost"
                  size="lg"
                  className="text-white border border-white/25 hover:bg-white/10"
                >
                  Staff & Citizen Login
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Compact Live Health Status */}
        <section id="system-status" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
          <div className="surface-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-slate-700">
                <Database className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                <span className="font-medium text-slate-900">Service status</span>
                <span className="text-slate-400">·</span>
                <span className="font-mono text-xs text-slate-500">GET /api/health</span>
              </div>

              <div className="flex items-center gap-3">
                {health?.database?.connected ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D]">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                    Database connected
                  </span>
                ) : health ? (
                  <button
                    type="button"
                    onClick={() => setShowSetup((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 hover:text-amber-950 cursor-pointer"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    Database {health.database?.status || 'unconfigured'} — setup guide
                    {showSetup ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                ) : healthError ? (
                  <span className="text-xs text-[#DC2626]">{healthError}</span>
                ) : null}
              </div>
            </div>

            {showSetup && health && !health.database?.connected && (
              <div className="px-5 py-4 bg-amber-50/70 border-t border-amber-200/70 text-xs text-amber-950 space-y-2">
                <p>
                  Add the following values in <strong>Settings &gt; Secrets</strong> in AI Studio
                  and restart the server to activate login, uploads, and MongoDB persistence:
                </p>
                {health.configuration?.missingSecrets?.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {health.configuration.missingSecrets.map((item) => (
                      <li key={item.name} className="flex flex-wrap gap-1.5">
                        <span className="font-mono font-semibold">{item.name}</span>
                        <span className="text-amber-800">— {item.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-[#E2E8E5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <BrandMark className="w-6 h-6" />
            <span>Saaf Karachi — Independent waste complaint demo (not an official municipal service).</span>
          </div>
          <div className="flex items-center gap-5 font-medium">
            <Link to="/login" className="hover:text-[#14532D]">Login</Link>
            <Link to="/register" className="hover:text-[#14532D]">Register</Link>
            <Link to="/admin/login" className="hover:text-[#14532D]">Admin</Link>
            <Link to="/worker/login" className="hover:text-[#14532D]">Worker</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
