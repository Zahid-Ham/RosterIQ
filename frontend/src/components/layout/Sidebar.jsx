import { NavLink } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Calendar,
  CalendarDays,
  Check,
  Home,
  Layers,
  LayoutGrid,
  Settings,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'WORKSPACE',
    items: [
      { to: '/app', label: 'Overview', icon: Home, end: true },
      { to: '/app/rosters', label: 'Roster Planner', icon: Calendar },
      { to: '/app/coverage', label: 'Coverage', icon: BarChart3 },
      { to: '/app/conflicts', label: 'Conflict Center', icon: AlertTriangle },
    ],
  },
  {
    label: 'RESOURCES',
    items: [
      { to: '/app/employees', label: 'Employees', icon: Users },
      { to: '/app/brands', label: 'Brands & Processes', icon: Layers },
      { to: '/app/pods', label: 'Pods', icon: LayoutGrid },
      { to: '/app/allocations', label: 'Allocations', icon: ArrowLeftRight },
      { to: '/app/availability', label: 'Availability', icon: CalendarDays },
    ],
  },
  {
    label: 'CONFIGURATION',
    items: [
      { to: '/app/rules', label: 'Working Rules', icon: SlidersHorizontal },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function Sidebar({ isOpen, onClose }) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-[var(--sidebar-width)] shrink-0 flex-col border-r border-border bg-surface transition-transform duration-150 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Wordmark */}
        <div className="flex h-[var(--header-height)] items-center justify-between px-5">
          <NavLink
            to="/app"
            data-tour="app-brand"
            className="flex items-center gap-2.5"
            onClick={onClose}
            aria-label="RosterIQ Home"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-white"
              aria-hidden="true"
            >
              <Check className="h-4 w-4 stroke-[2.75]" />
            </span>
            <span className="text-[19px] font-bold tracking-tight text-content">
              RosterIQ
            </span>
          </NavLink>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded p-1 text-content-secondary hover:bg-surface-muted lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
          {NAV_GROUPS.map((group, groupIdx) => (
            <div
              key={group.label}
              data-tour={group.label === 'RESOURCES' ? 'sidebar-resources' : undefined}
              className={groupIdx > 0 ? 'mt-5 border-t border-border/70 pt-4' : ''}
            >
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-content-muted">
                {group.label}
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onClose}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] transition-colors duration-150 ${
                            isActive
                              ? 'bg-brand-soft font-medium text-brand'
                              : 'font-normal text-content-secondary hover:bg-surface-muted hover:text-content'
                          }`
                        }
                      >
                        <Icon className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
