import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, ChevronDown, Menu, Moon, Settings, Sun } from 'lucide-react';
import { ConnectionStatus } from '../common/ConnectionStatus.jsx';
import { ContextualHelpButton } from '../../guided-experience/components/ContextualHelpButton.jsx';
import { GuidedDemoButton } from '../../guided-experience/components/GuidedDemoButton.jsx';
import { useTheme } from '../../contexts/ThemeContext.jsx';

const ROUTE_TITLES = {
  '/app': { section: 'Workspace', page: 'Overview' },
  '/app/rosters': { section: 'Workspace', page: 'Roster Planner' },
  '/app/coverage': { section: 'Workspace', page: 'Coverage' },
  '/app/conflicts': { section: 'Workspace', page: 'Conflict Resolution Center' },
  '/app/employees': { section: 'Workspace', page: 'Employee Management' },
  '/app/brands': { section: 'Workspace', page: 'Brands & Processes Management' },
  '/app/pods': { section: 'Workspace', page: 'Pods & Resource Allocations Management' },
  '/app/allocations': { section: 'Workspace', page: 'Resource Allocations' },
  '/app/availability': { section: 'Workspace', page: 'Leave & Availability Management' },
  '/app/rules': { section: 'Workspace', page: 'Working Rules & Calendars Management' },
  '/app/settings': { section: 'Workspace', page: 'Workspace Settings' },
};

export function Header({ onOpenMenu, conflictCount = 0, conflictItems = [] }) {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [profileOpen, setProfileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const headerRef = useRef(null);

  const crumb = ROUTE_TITLES[location.pathname] || {
    section: 'Workspace',
    page: 'Overview',
  };

  useEffect(() => {
    const onDocClick = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setProfileOpen(false);
        setBellOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-20 flex h-[var(--header-height)] shrink-0 items-center justify-between border-b border-border bg-surface px-4 lg:px-6"
    >
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="rounded p-1.5 text-content-secondary hover:bg-surface-muted lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13.5px]">
          <span className="hidden text-content-secondary sm:inline">{crumb.section}</span>
          <span className="hidden text-content-muted sm:inline" aria-hidden="true">
            /
          </span>
          <span className="truncate font-semibold text-content">{crumb.page}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <ContextualHelpButton />
        <GuidedDemoButton />
        <div className="hidden md:block">
          <ConnectionStatus />
        </div>

        {/* Notifications (real conflicts only) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setBellOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-label={
              conflictCount > 0
                ? `${conflictCount} blocking roster conflicts`
                : 'Roster alerts'
            }
            aria-expanded={bellOpen}
            className="relative rounded-md p-2 text-content-secondary transition-colors hover:bg-surface-muted hover:text-content"
          >
            <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
            {conflictCount > 0 && (
              <span
                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-status-danger ring-2 ring-surface"
                aria-hidden="true"
              />
            )}
          </button>

          {bellOpen && (
            <div
              role="region"
              aria-label="Blocking conflict notifications"
              className="absolute right-0 mt-1.5 w-80 rounded-md border border-border bg-surface p-3 shadow-sm"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-content">Roster Alerts</span>
                <span className="text-[11px] text-content-muted">
                  {conflictCount} blocking
                </span>
              </div>
              {conflictItems.length === 0 ? (
                <p className="py-2 text-xs text-content-secondary">
                  No blocking conflicts on the active roster.
                </p>
              ) : (
                <ul className="space-y-2">
                  {conflictItems.slice(0, 4).map((c) => (
                    <li key={c.id}>
                      <Link
                        to={`/app/conflicts?conflictId=${encodeURIComponent(c.id)}${c.rosterId ? `&rosterId=${encodeURIComponent(c.rosterId)}` : ''}`}
                        onClick={() => setBellOpen(false)}
                        className="block rounded border border-border bg-surface-muted/60 px-2.5 py-1.5 text-xs hover:border-brand/50 hover:bg-brand-soft/40"
                      >
                        <div className="font-medium text-content">{c.title}</div>
                        <div className="text-[11px] text-content-secondary">{c.date}</div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                to="/app/conflicts"
                onClick={() => setBellOpen(false)}
                className="mt-2.5 block text-center text-xs font-medium text-brand hover:underline"
              >
                Open Conflict Center
              </Link>
            </div>
          )}
        </div>

        {/* Profile / Workspace menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setBellOpen(false);
            }}
            aria-label="Open workspace menu"
            aria-expanded={profileOpen}
            className="flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-1.5 transition-colors hover:bg-surface-muted"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
              RO
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
          </button>

          {profileOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-1.5 w-56 rounded-md border border-border bg-surface py-1.5 shadow-sm"
            >
              <div className="border-b border-border px-3 py-2">
                <div className="text-xs font-semibold text-content">RosterIQ Ops</div>
                <div className="text-[11px] text-content-secondary">Demo Workspace</div>
              </div>
              <div className="px-3 py-1.5 md:hidden">
                <ConnectionStatus />
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={toggleTheme}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-content-secondary hover:bg-surface-muted hover:text-content"
              >
                {theme === 'light' ? (
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Switch to {theme === 'light' ? 'dark' : 'light'} mode</span>
              </button>
              <Link
                to="/app/settings"
                role="menuitem"
                onClick={() => setProfileOpen(false)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-content-secondary hover:bg-surface-muted hover:text-content"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Workspace Settings</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
