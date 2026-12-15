import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, Layers, Settings, ShieldCheck, Users } from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import {
  AccessSettingsTab,
  AuditHistoryTab,
  GeneralSettingsTab,
  IntegrationsSettingsTab,
  SchedulingSettingsTab,
} from '../components/settings/SettingsTabsContent.jsx';
import { fetchHealth } from '../services/api.js';
import { auditEventsApi, demoApi } from '../services/resources.js';

const TABS = [
  { id: 'general', label: 'General', icon: Settings },
  { id: 'scheduling', label: 'Scheduling', icon: Calendar },
  { id: 'access', label: 'Access & Users', icon: Users },
  { id: 'integrations', label: 'Data & Integrations', icon: Layers },
  { id: 'audit', label: 'Audit & History', icon: ShieldCheck },
];

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'general';
  const section = searchParams.get('section') || 'profile';

  const [workspace, setWorkspace] = useState(null);
  const [scenarios, setScenarios] = useState([]);
  const [summary, setSummary] = useState(null);
  const [health, setHealth] = useState(null);
  const [auditEvents, setAuditEvents] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const [selectedScenario, setSelectedScenario] = useState('feasible_baseline');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [working, setWorking] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ws, sc, sum, aud] = await Promise.all([
        demoApi.getWorkspace(),
        demoApi.listScenarios(),
        demoApi.getSummary(),
        auditEventsApi.list({ pageSize: 50 }).catch(() => ({ items: [] })),
      ]);
      setWorkspace(ws);
      setScenarios(sc || []);
      setSummary(sum);
      setAuditEvents(aud.items || []);
      if (sum?.scenario) setSelectedScenario(sum.scenario);
    } catch (err) {
      setError(err?.message || 'Failed to load workspace settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetchHealth();
      setHealth(res);
    } catch {
      setHealth({ status: 'unavailable' });
    }
  }, []);

  useEffect(() => {
    loadData();
    refreshHealth();
  }, [loadData, refreshHealth]);

  useEffect(() => {
    if (activeTab === 'audit') {
      setAuditLoading(true);
      auditEventsApi
        .list({ pageSize: 100 })
        .then((res) => setAuditEvents(res.items || []))
        .catch(() => {})
        .finally(() => setAuditLoading(false));
    }
  }, [activeTab]);

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === undefined || v === '') next.delete(k);
      else next.set(k, String(v));
    });
    setSearchParams(next, { replace: true });
  };

  const handleReset = async () => {
    setWorking(true);
    setError(null);
    try {
      const updated = await demoApi.reset(selectedScenario);
      setSummary(updated);
      setFeedback(`Workspace reset and seeded with scenario "${selectedScenario}".`);
      setConfirmOpen(false);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Failed to reset demo workspace.');
      setConfirmOpen(false);
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-5 lg:px-7">
      <div className="mb-4">
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-content">
          Workspace Settings
        </h1>
        <p className="mt-1 text-[13.5px] text-content-secondary">
          Manage workspace profile, scheduling policies, operational defaults, access and audit configuration.
        </p>
      </div>

      {/* Horizontal 5-tab bar */}
      <div
        role="tablist"
        aria-label="Workspace settings tabs"
        className="mb-4 flex items-center gap-1 overflow-x-auto rounded-lg border border-border bg-surface px-2 pt-1.5"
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
              onClick={() => updateParams({ tab: t.id })}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] transition-colors ${
                active
                  ? 'border-brand bg-brand-soft/70 font-semibold text-brand rounded-t-md'
                  : 'border-transparent font-medium text-content-secondary hover:text-content'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div role="status" className="mb-3 flex items-center justify-between rounded-md border border-[#b9dfd0] bg-brand-soft px-3 py-2 text-[12.5px] font-medium text-brand">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading workspace settings…" />
      ) : error ? (
        <ErrorState title="Could not load settings" message={error} onRetry={loadData} />
      ) : (
        <>
          {activeTab === 'general' && (
            <GeneralSettingsTab
              section={section}
              onSectionChange={(s) => updateParams({ tab: 'general', section: s })}
              workspace={workspace}
              summary={summary}
              recentEvents={auditEvents}
              onOpenTab={(tab) => updateParams({ tab })}
            />
          )}
          {activeTab === 'scheduling' && <SchedulingSettingsTab />}
          {activeTab === 'access' && <AccessSettingsTab workspace={workspace} health={health} />}
          {activeTab === 'integrations' && (
            <IntegrationsSettingsTab
              health={health}
              onRefreshHealth={refreshHealth}
              scenarios={scenarios}
              selectedScenario={selectedScenario}
              onSelectScenario={setSelectedScenario}
              summary={summary}
              onOpenReset={() => setConfirmOpen(true)}
            />
          )}
          {activeTab === 'audit' && <AuditHistoryTab events={auditEvents} loading={auditLoading} />}
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Reset workspace sample data"
        message={`This will clear and reseed ONLY workspace "${workspace?.id}" using "${selectedScenario}". Continue?`}
        confirmLabel="Reset & Seed"
        variant="primary"
        loading={working}
        onConfirm={handleReset}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
