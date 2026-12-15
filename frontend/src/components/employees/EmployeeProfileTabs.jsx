import { Calendar, History, Layers, SlidersHorizontal, User } from 'lucide-react';

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'allocations', label: 'Allocations', icon: Layers },
  { id: 'availability', label: 'Availability', icon: Calendar },
  { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal },
  { id: 'history', label: 'History', icon: History },
];

export function EmployeeProfileTabs({ activeTab, onChange }) {
  return (
    <div
      role="tablist"
      aria-label="Employee profile sections"
      className="flex items-center gap-1 overflow-x-auto border-b border-border px-2"
    >
      {TABS.map((t) => {
        const Icon = t.icon;
        const active = activeTab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-[12.5px] transition-colors ${
              active
                ? 'border-brand font-semibold text-brand'
                : 'border-transparent font-medium text-content-secondary hover:text-content'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
