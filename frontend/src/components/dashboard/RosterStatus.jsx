import { AlertCircle, Check, Clock, X } from 'lucide-react';

const SOLVER_MAP = {
  optimal: { label: 'Optimal', cls: 'bg-[#e7f6ec] text-[#16803d]' },
  feasible: { label: 'Feasible', cls: 'bg-[#e7f6ec] text-[#16803d]' },
  partial: { label: 'Partial', cls: 'bg-[#fef6e4] text-[#b7791f]' },
  infeasible: { label: 'Infeasible', cls: 'bg-[#fdecec] text-[#c93636]' },
  unknown: { label: 'Unknown', cls: 'bg-[#f2f4f6] text-[#667085]' },
  model_invalid: { label: 'Model invalid', cls: 'bg-[#fdecec] text-[#c93636]' },
  failed: { label: 'Failed', cls: 'bg-[#fdecec] text-[#c93636]' },
};

const VALIDATION_MAP = {
  valid: { label: 'Valid', cls: 'bg-[#e7f6ec] text-[#16803d]', Icon: Check },
  invalid: { label: 'Invalid', cls: 'bg-[#fdecec] text-[#c93636]', Icon: X },
  stale: { label: 'Stale', cls: 'bg-[#fef6e4] text-[#b7791f]', Icon: AlertCircle },
  not_validated: { label: 'Not validated', cls: 'bg-[#f2f4f6] text-[#667085]', Icon: Clock },
};

const LIFECYCLE_MAP = {
  draft: { label: 'Draft', cls: 'bg-[#f2f4f6] text-[#475467]' },
  published: { label: 'Published', cls: 'bg-[#e7f6ec] text-[#16803d]' },
  archived: { label: 'Archived', cls: 'bg-[#f2f4f6] text-[#8a94a6]' },
};

export function SolverStatusBadge({ status }) {
  const cfg = SOLVER_MAP[status] || { label: status || 'Unknown', cls: 'bg-[#f2f4f6] text-[#667085]' };
  return (
    <span className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function ValidationStatusBadge({ status }) {
  const cfg = VALIDATION_MAP[status] || VALIDATION_MAP.not_validated;
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function LifecycleStatusBadge({ status }) {
  const cfg = LIFECYCLE_MAP[status] || LIFECYCLE_MAP.draft;
  return (
    <span className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}
