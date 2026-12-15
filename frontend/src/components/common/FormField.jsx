export function FormField({ id, label, error, required = false, hint, children }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-content-secondary">
        {label}
        {required && <span className="ml-0.5 text-status-danger">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-content-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-[11px] font-medium text-status-danger">
          {error}
        </p>
      )}
    </div>
  );
}
