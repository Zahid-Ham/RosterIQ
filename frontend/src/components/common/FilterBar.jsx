export function FilterBar({ children }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface px-3 py-2">
      {children}
    </div>
  );
}
