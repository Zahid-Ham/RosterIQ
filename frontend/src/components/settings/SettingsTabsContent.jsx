import { Link } from 'react-router-dom';
import {
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Database,
  Info,
  Layers,
  ListChecks,
  Moon,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Users,
} from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext.jsx';

function KV({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/50 py-1.5 text-[12px] last:border-b-0">
      <span className="text-content-secondary">{label}</span>
      <span className="text-right font-medium text-content">{value}</span>
    </div>
  );
}

const GENERAL_SECTIONS = [
  { id: 'profile', label: 'Workspace Profile', icon: Building2 },
  { id: 'defaults', label: 'Operational Defaults', icon: SlidersHorizontal },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'preferences', label: 'Preferences', icon: ListChecks },
];

export function GeneralSettingsTab({
  section,
  onSectionChange,
  workspace,
  summary,
  recentEvents,
  onOpenTab,
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left secondary navigation */}
      <aside className="rounded-lg border border-border bg-surface p-2 lg:col-span-3 lg:self-start">
        <nav aria-label="General settings sections" className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
          {GENERAL_SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSectionChange(s.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-[12.5px] transition-colors ${
                  active
                    ? 'bg-brand-soft font-semibold text-brand'
                    : 'font-medium text-content-secondary hover:bg-surface-muted hover:text-content'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{s.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Right content */}
      <div className="space-y-4 lg:col-span-9">
        {section === 'profile' && (
          <>
            {/* Workspace Profile */}
            <section className="rounded-lg border border-border bg-surface p-4">
              <div className="mb-3 flex flex-wrap items-center gap-3 border-b border-border/60 pb-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand"
                  aria-hidden="true"
                >
                  <Building2 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-[15.5px] font-bold text-content">Workspace Profile</h2>
                  <p className="text-[12px] text-content-secondary">
                    Basic information and operational context for this isolated workspace.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-2">
                <KV label="Workspace name" value={workspace?.name || workspace?.id || '—'} />
                <KV
                  label="Workspace status"
                  value={
                    <span className="rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[11px] font-semibold text-[#16803d]">
                      Active
                    </span>
                  }
                />
                <KV label="Workspace ID" value={<span className="font-mono text-[11.5px]">{workspace?.id || '—'}</span>} />
                <KV label="Workspace type" value={<span className="capitalize">{workspace?.workspaceType || 'demo'}</span>} />
                <KV label="Time zone" value={workspace?.timezone || 'Asia/Kolkata'} />
                <KV label="Active scenario" value={summary?.scenario || 'Not seeded'} />
              </div>
            </section>

            {/* Workspace at a glance */}
            <section className="rounded-lg border border-border bg-surface p-4">
              <h3 className="mb-3 flex items-center gap-1.5 text-[13.5px] font-semibold text-content">
                <Info className="h-4 w-4 text-content-muted" aria-hidden="true" />
                Workspace at a glance
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {[
                  { label: 'Active employees', value: summary?.activeEmployeeCount ?? '—', to: '/app/employees', icon: Users },
                  { label: 'Active brands', value: summary?.activeBrandCount ?? '—', to: '/app/brands', icon: Layers },
                  { label: 'Active pods', value: summary?.podCount ?? '—', to: '/app/pods', icon: Building2 },
                  { label: 'Operating calendars', value: summary?.calendarCount ?? '—', to: '/app/rules', icon: Calendar },
                  { label: 'Brand-process configs', value: summary?.brandProcessCount ?? '—', to: '/app/brands', icon: Layers },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <Link
                      key={m.label}
                      to={m.to}
                      className="flex items-center gap-2.5 rounded-md border border-border bg-surface px-3 py-2.5 transition-colors hover:border-brand/50 hover:bg-surface-muted/40"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-soft text-[#287a60]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[18px] font-bold leading-tight tabular-nums text-content">
                          {m.value}
                        </div>
                        <div className="truncate text-[10.5px] font-medium text-content-secondary">
                          {m.label}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Scheduling policy summary + Recent config activity */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <section className="rounded-lg border border-border bg-surface p-4 xl:col-span-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-[13.5px] font-semibold text-content">Scheduling policy (summary)</h3>
                  <button
                    type="button"
                    onClick={() => onOpenTab('scheduling')}
                    className="rounded border border-border px-2 py-0.5 text-[11px] font-medium text-brand hover:bg-brand-soft"
                  >
                    Manage policy
                  </button>
                </div>
                <KV label="Scheduling horizon" value="Calendar month" />
                <KV label="Roster lifecycle" value="Draft → Published → Archived" />
                <KV label="Publication guard" value="Block if blocking conflicts or stale" />
                <KV label="Assignment modes" value="Fixed & Flexible" />
                <KV label="Stale roster detection" value="Automatic (input fingerprint)" />
              </section>

              <section className="rounded-lg border border-border bg-surface p-4 xl:col-span-7">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-content">
                    <ShieldCheck className="h-4 w-4 text-content-muted" aria-hidden="true" />
                    Recent configuration activity
                  </h3>
                  <button
                    type="button"
                    onClick={() => onOpenTab('audit')}
                    className="text-[11.5px] font-semibold text-brand hover:underline"
                  >
                    View full history →
                  </button>
                </div>
                {recentEvents.length === 0 ? (
                  <p className="py-5 text-center text-[12px] text-content-secondary">
                    No configuration activity recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12px]">
                      <thead>
                        <tr className="border-b border-border text-[11px] text-content-secondary">
                          <th className="py-1.5 pr-2 font-medium">Date &amp; time</th>
                          <th className="py-1.5 pr-2 font-medium">Action</th>
                          <th className="py-1.5 pr-2 font-medium">Entity</th>
                          <th className="py-1.5 font-medium">Actor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentEvents.slice(0, 5).map((ev) => (
                          <tr key={ev.id} className="border-b border-border/50 last:border-b-0">
                            <td className="whitespace-nowrap py-1.5 pr-2 text-[11px] text-content-secondary">
                              {ev.timestamp ? new Date(ev.timestamp).toLocaleString() : '—'}
                            </td>
                            <td className="py-1.5 pr-2">
                              <span className="rounded bg-brand-soft px-1.5 py-0.5 text-[10.5px] font-semibold text-brand">
                                {ev.action}
                              </span>
                            </td>
                            <td className="py-1.5 pr-2 text-content-secondary">
                              {ev.entityType} · <span className="font-mono text-[10.5px]">{ev.entityId}</span>
                            </td>
                            <td className="py-1.5 text-content-secondary">{ev.actorId || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          </>
        )}

        {section === 'defaults' && (
          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="mb-1 text-[15px] font-semibold text-content">Operational Defaults</h2>
            <p className="mb-3 text-[12px] text-content-secondary">
              System defaults applied when creating new resources. Individual records override these values.
            </p>
            <KV label="Default daily employee capacity" value="480 minutes (8h)" />
            <KV label="Default weekly rest requirement" value="1 day per Mon–Sun week" />
            <KV label="Default planning horizon" value="Calendar month (Asia/Kolkata)" />
            <KV label="Default assignment mode" value="Flexible (effort-based)" />
            <p className="mt-3 text-[11.5px] text-content-secondary">
              Update individual settings in{' '}
              <Link to="/app/employees" className="font-medium text-brand hover:underline">
                Employees
              </Link>{' '}
              or{' '}
              <Link to="/app/brands" className="font-medium text-brand hover:underline">
                Brands &amp; Processes
              </Link>
              .
            </p>
          </section>
        )}

        {section === 'notifications' && (
          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="mb-1 text-[15px] font-semibold text-content">In-App Notifications</h2>
            <p className="mb-3 text-[12px] text-content-secondary">
              RosterIQ delivers real-time in-app alerts only. Email, SMS, and push channels are not configured.
            </p>
            <KV label="Blocking roster conflicts" value="Always visible in header alert menu" />
            <KV label="Stale roster detection" value="Banner & publication guard enabled" />
            <KV label="Validation & edit previews" value="Displayed inline before applying changes" />
          </section>
        )}

        {section === 'preferences' && (
          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="mb-1 text-[15px] font-semibold text-content">Application Preferences</h2>
            <p className="mb-3 text-[12px] text-content-secondary">
              Browser-local display preferences saved in local storage.
            </p>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
              <div>
                <div className="text-[13px] font-medium text-content">Color theme</div>
                <div className="text-[11.5px] text-content-secondary">
                  Current theme: <strong className="capitalize">{theme}</strong> (light mode is default)
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-[12.5px] font-medium text-content hover:bg-surface-muted"
              >
                {theme === 'light' ? (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                )}
                Switch to {theme === 'light' ? 'dark' : 'light'}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export function SchedulingSettingsTab() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="mb-2 text-[14.5px] font-semibold text-content">Scheduling Engine</h2>
        <KV label="Optimization engine" value="Google OR-Tools CP-SAT" />
        <KV label="Planning horizon" value="Calendar month (28–31 days)" />
        <KV label="Primary mode" value="Strict feasibility model" />
        <KV label="Fallback diagnostic mode" value="Shortage-aware partial model" />
        <KV label="Independent validator" value="Enabled (runs post-solve & pre-publish)" />
        <KV label="Revision & snapshot tracking" value="Enabled (optimistic concurrency)" />
      </section>

      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="mb-2 text-[14.5px] font-semibold text-content">Mandatory Constraints (Read-Only)</h2>
        <p className="mb-2 text-[11.5px] text-content-secondary">
          These constraints cannot be disabled from Settings; they guarantee schedule validity.
        </p>
        <ul className="space-y-1 text-[12px] text-content">
          {[
            'Approved leave, comp-off & mandatory unavailability',
            'Employee public holiday entitlement',
            'Process skill eligibility & effective allocation dates',
            'Shared global daily employee capacity',
            'Fixed assignment window & exclusive-shift compatibility',
            'Weekly rest (1 day per complete Mon–Sun week)',
            'Brand operating calendar & minimum staffing requirements',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16803d]" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 lg:col-span-2">
        <h2 className="mb-2 text-[14.5px] font-semibold text-content">Authoritative Rule Precedence</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-[12px]">
          <div className="rounded-md border border-border bg-surface-muted/40 p-3">
            <div className="font-semibold text-content">Operating Calendar Status</div>
            <ol className="mt-1.5 list-decimal pl-4 text-content-secondary space-y-0.5">
              <li>Date-specific operating exception</li>
              <li>Public holiday operating policy</li>
              <li>Recurring weekday operating rule</li>
            </ol>
          </div>
          <div className="rounded-md border border-border bg-surface-muted/40 p-3">
            <div className="font-semibold text-content">Minimum Staffing Requirement</div>
            <ol className="mt-1.5 list-decimal pl-4 text-content-secondary space-y-0.5">
              <li>Date-specific staffing override</li>
              <li>Weekday-specific staffing override</li>
              <li>Default brand-process minimum staffing</li>
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}

export function AccessSettingsTab({ workspace, health }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="mb-2 text-[14.5px] font-semibold text-content">Current Session</h2>
        <KV label="Workspace ID" value={<span className="font-mono text-[11.5px]">{workspace?.id || '—'}</span>} />
        <KV
          label="Authentication mode"
          value={
            health?.environment === 'production'
              ? 'Firebase Anonymous Auth (ID Token)'
              : 'Isolated development session (X-Demo-Session)'
          }
        />
        <KV label="Environment" value={health?.environment || 'unknown'} />
        <KV label="Workspace isolation" value="Enforced server-side per workspace ID" />
      </section>

      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="mb-2 text-[14.5px] font-semibold text-content">Access Boundaries</h2>
        <p className="text-[12px] leading-relaxed text-content-secondary">
          Operational employee records (agents, pod leads) are distinct from authenticated application sessions.
          In production, Firebase Anonymous Authentication grants each visitor an isolated workspace scoped to their UID.
          No raw tokens or credentials are displayed in the UI.
        </p>
      </section>
    </div>
  );
}

export function IntegrationsSettingsTab({
  health,
  onRefreshHealth,
  scenarios,
  selectedScenario,
  onSelectScenario,
  summary,
  onOpenReset,
}) {
  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-border bg-surface p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-[14.5px] font-semibold text-content">
            <Database className="h-4 w-4 text-content-muted" aria-hidden="true" />
            Backend &amp; Repository Status
          </h2>
          <button
            type="button"
            onClick={onRefreshHealth}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-[12px] font-medium text-content hover:bg-surface-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>
        <KV label="API status" value={health?.status === 'ok' ? 'Connected' : 'Unavailable'} />
        <KV label="Service version" value={health?.version || '—'} />
        <KV
          label="Repository mode"
          value={
            health?.repository === 'firestore'
              ? 'Firebase Firestore (persistent)'
              : 'in_memory (non-persistent dev/test)'
          }
        />
        <KV label="Scheduling engine" value="OR-Tools CP-SAT (server-side)" />
      </section>

      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="mb-1 text-[14.5px] font-semibold text-content">Demo Scenario &amp; Reset</h2>
        <p className="mb-3 text-[12px] text-content-secondary">
          Resetting clears and reseeds only your isolated workspace. All sample names, brands, and holidays are synthetic fictional data.
        </p>
        <div className="space-y-2">
          {scenarios.map((sc) => (
            <label
              key={sc.key}
              className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-3 text-[12px] ${
                selectedScenario === sc.key
                  ? 'border-brand bg-brand-soft/40'
                  : 'border-border bg-surface hover:bg-surface-muted'
              }`}
            >
              <input
                type="radio"
                name="demo-scenario"
                value={sc.key}
                checked={selectedScenario === sc.key}
                onChange={() => onSelectScenario(sc.key)}
                className="mt-0.5"
              />
              <div>
                <div className="font-semibold text-content">{sc.name}</div>
                <div className="mt-0.5 text-content-secondary">{sc.description}</div>
              </div>
            </label>
          ))}
        </div>
        <div className="mt-3">
          <button
            type="button"
            onClick={onOpenReset}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[12.5px] font-semibold text-white hover:bg-brand-hover"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset &amp; Seed Selected Scenario
          </button>
        </div>
      </section>

      {summary && (
        <section data-tour="demo-dataset-summary" className="rounded-lg border border-border bg-surface p-4">
          <h2 className="mb-3 text-[14.5px] font-semibold text-content">Live Dataset Summary</h2>
          <div className="grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-3 lg:grid-cols-5">
            {[
              ['Employees', `${summary.activeEmployeeCount} / ${summary.employeeCount}`],
              ['Brands', `${summary.activeBrandCount} / ${summary.brandCount}`],
              ['Pods', summary.podCount],
              ['Processes', summary.processCount],
              ['Brand Processes', summary.brandProcessCount],
              ['Allocations', `${summary.primaryAllocationCount}P / ${summary.backupAllocationCount}B`],
              ['Single-Resource Brands', `${summary.singleResourceBrandCount} (${Math.round(summary.singleResourceBrandRatio * 100)}%)`],
              ['Calendars', summary.calendarCount],
              ['Holidays', summary.holidayCount],
              ['Absences', summary.absenceCount],
            ].map(([label, val]) => (
              <div key={label} className="rounded-md border border-border bg-surface-muted/60 px-3 py-2">
                <div className="text-[11px] text-content-muted">{label}</div>
                <div className="mt-0.5 text-[14px] font-semibold tabular-nums text-content">{val}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function AuditHistoryTab({ events, loading }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="mb-2 text-[14.5px] font-semibold text-content">Audit &amp; Configuration History</h2>
      {loading ? (
        <p className="py-6 text-center text-[12px] text-content-secondary">Loading audit events…</p>
      ) : events.length === 0 ? (
        <p className="rounded border border-dashed border-border py-8 text-center text-[12px] text-content-secondary">
          No audit events recorded for this workspace yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-border text-[11px] text-content-secondary">
                <th className="py-2 pr-2 font-medium">Timestamp</th>
                <th className="py-2 pr-2 font-medium">Action</th>
                <th className="py-2 pr-2 font-medium">Entity type</th>
                <th className="py-2 pr-2 font-medium">Entity ID</th>
                <th className="py-2 pr-2 font-medium">Actor</th>
                <th className="py-2 font-medium">Changed fields</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id} className="border-b border-border/50 last:border-b-0">
                  <td className="whitespace-nowrap py-2 pr-2 text-[11.5px] text-content-secondary">
                    {ev.timestamp ? new Date(ev.timestamp).toLocaleString() : '—'}
                  </td>
                  <td className="py-2 pr-2 font-medium text-content">{ev.action}</td>
                  <td className="py-2 pr-2 text-content-secondary">{ev.entityType}</td>
                  <td className="py-2 pr-2 font-mono text-[11px] text-content-secondary">{ev.entityId}</td>
                  <td className="py-2 pr-2 text-content-secondary">{ev.actorId || '—'}</td>
                  <td className="py-2 font-mono text-[11px] text-content-secondary">
                    {ev.changedFields ? Object.keys(ev.changedFields).join(', ') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
