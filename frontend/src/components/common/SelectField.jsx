export function SelectField({ id, value, onChange, options, placeholder, ariaLabel, className = '' }) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`rounded border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-content focus:border-brand focus:outline-none ${className}`}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
