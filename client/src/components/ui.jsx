import { useEffect, useState } from 'react';
import { AlertCircle, ImageOff, Loader2, X } from 'lucide-react';
import { AVAILABILITY_LABELS, STATUS_LABELS } from '../constants.js';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  loading = false,
  disabled = false,
  type = 'button',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16A34A] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100';

  const variants = {
    primary: 'bg-[#15803D] text-white shadow-sm hover:bg-[#166534] hover:shadow',
    secondary: 'bg-white text-[#0F172A] border border-slate-200 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:bg-slate-50 hover:border-slate-300',
    soft: 'bg-[#F0FDF4] text-[#14532D] border border-emerald-200/80 hover:bg-emerald-100/70',
    danger: 'bg-[#DC2626] text-white shadow-sm hover:bg-[#B91C1C]',
    ghost: 'bg-transparent text-slate-700 hover:bg-slate-100',
  };

  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs min-h-[36px]',
    md: 'px-4 py-2 text-sm min-h-[42px]',
    lg: 'px-6 py-3 text-sm min-h-[48px]',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Input({ label, error, hint, id, className = '', ...props }) {
  const inputId = id || props.name;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-slate-800">
          {label}
          {props.required && <span className="text-[#DC2626] ml-0.5">*</span>}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 min-h-[44px] transition-shadow focus:border-[#16A34A] focus:outline-none focus:ring-4 focus:ring-[#16A34A]/12 ${
          error ? 'border-[#DC2626]' : 'border-slate-200 hover:border-slate-300'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
      {!error && hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Select({ label, error, hint, id, children, className = '', ...props }) {
  const selectId = id || props.name;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-sm font-medium text-slate-800">
          {label}
          {props.required && <span className="text-[#DC2626] ml-0.5">*</span>}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 min-h-[44px] transition-shadow focus:border-[#16A34A] focus:outline-none focus:ring-4 focus:ring-[#16A34A]/12 ${
          error ? 'border-[#DC2626]' : 'border-slate-200 hover:border-slate-300'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
      {!error && hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Textarea({ label, error, hint, id, className = '', rows = 4, ...props }) {
  const areaId = id || props.name;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={areaId} className="text-sm font-medium text-slate-800">
          {label}
          {props.required && <span className="text-[#DC2626] ml-0.5">*</span>}
        </label>
      )}
      <textarea
        id={areaId}
        rows={rows}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-shadow focus:border-[#16A34A] focus:outline-none focus:ring-4 focus:ring-[#16A34A]/12 ${
          error ? 'border-[#DC2626]' : 'border-slate-200 hover:border-slate-300'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
      {!error && hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Card({ children, className = '', padding = 'p-5 sm:p-6' }) {
  return (
    <div className={`surface-card rounded-2xl ${padding} ${className}`}>
      {children}
    </div>
  );
}

export function StatCard({ label, value, sublabel, tone = 'default' }) {
  const valueTone =
    tone === 'critical'
      ? 'text-[#B91C1C]'
      : tone === 'brand'
      ? 'text-[#14532D]'
      : tone === 'amber'
      ? 'text-[#B45309]'
      : 'text-slate-900';

  const topTint =
    tone === 'critical'
      ? 'bg-red-50/45 border-red-200/70'
      : tone === 'brand'
      ? 'bg-[#F0FDF4]/65 border-emerald-200/70'
      : tone === 'amber'
      ? 'bg-amber-50/45 border-amber-200/70'
      : 'bg-white border-[#E2E8E5]';

  return (
    <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col gap-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${topTint}`}>
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <span className={`text-2xl sm:text-3xl font-bold tracking-tight tabular-nums font-display ${valueTone}`}>
        {value ?? '—'}
      </span>
      {sublabel && <span className="text-xs text-slate-500">{sublabel}</span>}
    </div>
  );
}

export function Badge({ type = 'status', value, className = '' }) {
  const statusStyles = {
    PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
    ASSIGNED: 'bg-blue-50 text-blue-800 border-blue-200',
    ACCEPTED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-200',
    SUBMITTED_FOR_VERIFICATION: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    VERIFIED: 'bg-[#14532D] text-white border-[#14532D]',
  };

  const priorityStyles = {
    Critical: 'bg-red-50 text-red-800 border-red-200',
    High: 'bg-orange-50 text-orange-800 border-orange-200',
    Medium: 'bg-amber-50 text-amber-800 border-amber-200',
    Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  };

  const availabilityStyles = {
    AVAILABLE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    BUSY: 'bg-amber-50 text-amber-800 border-amber-200',
    OFFLINE: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const accountStyles = {
    Active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Inactive: 'bg-red-50 text-red-800 border-red-200',
  };

  let styles = 'bg-slate-100 text-slate-700 border-slate-200';
  let label = value || '—';

  if (type === 'status') {
    styles = statusStyles[value] || styles;
    label = STATUS_LABELS[value] || value;
  } else if (type === 'priority' || type === 'severity' || type === 'hotspot') {
    styles = priorityStyles[value] || styles;
    label = `${value}`;
  } else if (type === 'availability') {
    styles = availabilityStyles[value] || styles;
    label = AVAILABILITY_LABELS[value] || value;
  } else if (type === 'account') {
    styles = accountStyles[value] || styles;
  } else if (type === 'review') {
    styles =
      value === 'CONFIRMED'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : value === 'DISMISSED'
        ? 'bg-slate-100 text-slate-600 border-slate-200'
        : 'bg-blue-50 text-blue-800 border-blue-200';
    label = value === 'PENDING' ? 'Pending Review' : value === 'CONFIRMED' ? 'Confirmed Duplicate' : 'Not Duplicate';
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${styles} ${className}`}
    >
      {label}
    </span>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`bg-white border border-slate-200 rounded-xl shadow-xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-[#14532D] truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Spinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-slate-600">
      <Loader2 className="w-5 h-5 animate-spin text-[#16A34A]" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, description, action = null }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 bg-white border border-slate-200 rounded-xl">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="text-sm text-slate-600 mt-1.5 max-w-md">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry = null }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6 bg-red-50/70 border border-red-200 rounded-xl">
      <AlertCircle className="w-6 h-6 text-[#DC2626] mb-2" aria-hidden="true" />
      <p className="text-sm font-medium text-red-900 max-w-lg">{message || 'Unable to load data.'}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}

export function SafeImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-500 text-xs gap-1.5 ${className}`}
      >
        <ImageOff className="w-5 h-5" aria-hidden="true" />
        <span>Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function DemoNotice({ compact = false }) {
  if (compact) {
    return (
      <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
        Demonstration data
      </span>
    );
  }
  return (
    <div className="px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
      <strong>Demonstration data:</strong> Some records shown below are seeded fictional entries for
      testing Saaf Karachi workflows. Not an official municipal service.
    </div>
  );
}
