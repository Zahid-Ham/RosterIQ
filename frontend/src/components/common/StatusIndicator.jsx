const TONE_CLASSES = {
  success: 'border-status-success/30 bg-status-success-bg text-status-success',
  warning: 'border-status-warning/30 bg-status-warning-bg text-status-warning',
  danger: 'border-status-danger/30 bg-status-danger-bg text-status-danger',
  neutral: 'border-border bg-surface-muted text-content-secondary',
  accent: 'border-brand/30 bg-brand-soft text-brand',
};

export function StatusIndicator({ label, tone = 'neutral' }) {
  const cls = TONE_CLASSES[tone] || TONE_CLASSES.neutral;
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {label}
    </span>
  );
}
