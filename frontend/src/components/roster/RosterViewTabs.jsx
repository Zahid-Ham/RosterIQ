import { Building2, GitBranch, Layers, User, Users } from 'lucide-react';

const TABS = [
  { id: 'company', label: 'Company View', icon: Users },
  { id: 'pod', label: 'Pod View', icon: Building2 },
  { id: 'brand', label: 'Brand View', icon: Layers },
  { id: 'process', label: 'Process View', icon: GitBranch },
  { id: 'employee', label: 'Employee View', icon: User },
];

export function RosterViewTabs({ activeView, onChange }) {
  return (
    <div
      role="tablist"
      aria-label="Roster views"
      data-tour="roster-view-switcher"
      className="flex items-center gap-1 overflow-x-auto border-b border-border bg-surface px-2 pt-2 rounded-t-lg border-x border-t"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = activeView === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-t-md border-b-2 px-4 py-2.5 text-[13.5px] transition-colors ${
              active
                ? 'border-brand bg-brand-soft font-medium text-brand'
                : 'border-transparent font-normal text-content-secondary hover:bg-surface-muted hover:text-content'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
