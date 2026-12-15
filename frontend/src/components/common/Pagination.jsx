export function Pagination({ page, pageSize, total, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize && page === 1) {
    return (
      <div className="mt-2.5 text-xs text-content-muted">
        Showing {total} {total === 1 ? 'record' : 'records'}
      </div>
    );
  }

  return (
    <div className="mt-3 flex items-center justify-between text-xs text-content-secondary">
      <span>
        Page {page} of {totalPages} ({total} total)
      </span>
      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded border border-border-strong bg-surface px-2.5 py-1 hover:bg-surface-muted disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded border border-border-strong bg-surface px-2.5 py-1 hover:bg-surface-muted disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
