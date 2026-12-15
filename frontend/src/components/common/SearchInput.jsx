import { Search } from 'lucide-react';

export function SearchInput({ value, onChange, placeholder = 'Search…', label = 'Search' }) {
  return (
    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
      <label className="sr-only">{label}</label>
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-content-muted"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded border border-border-strong bg-surface py-1.5 pl-8 pr-3 text-[13px] text-content placeholder:text-content-muted focus:border-brand focus:outline-none"
      />
    </div>
  );
}
