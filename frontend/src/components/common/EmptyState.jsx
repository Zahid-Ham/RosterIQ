import { Inbox } from 'lucide-react';

export function EmptyState({
  title = 'No items yet',
  description = 'Content for this module will appear here once configured.',
  action = null,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
      <Inbox className="mb-3 h-6 w-6 text-content-muted" aria-hidden="true" />
      <h2 className="text-sm font-semibold text-content">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-content-secondary">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
