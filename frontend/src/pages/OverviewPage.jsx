import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Play } from 'lucide-react';
import { MonthSelector } from '../components/dashboard/MonthSelector.jsx';
import { OverviewMetrics } from '../components/dashboard/OverviewMetrics.jsx';
import { CoverageTrendChart } from '../components/dashboard/CoverageTrendChart.jsx';
import { PodOverview } from '../components/dashboard/PodOverview.jsx';
import { RecentRosterTable } from '../components/dashboard/RecentRosterTable.jsx';
import { GenerateRosterDialog } from '../components/dashboard/GenerateRosterDialog.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { useOverviewData } from '../hooks/useOverviewData.js';
import { rostersApi } from '../services/rosters.js';

export function OverviewPage() {
  const outletCtx = useOutletContext() || {};
  const setHeaderAlerts = outletCtx.setHeaderAlerts;

  const [period, setPeriod] = useState({ year: 2026, month: 12 });
  const [selectedRosterId, setSelectedRosterId] = useState(null);
  const [genOpen, setGenOpen] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);

  const { data, loading, error, refresh } = useOverviewData(
    period.year,
    period.month,
    selectedRosterId
  );

  // Sync header notification bell with real blocking conflicts
  useEffect(() => {
    if (!setHeaderAlerts) return;
    if (data?.selectedRoster) {
      setHeaderAlerts({
        count: data.selectedRoster.blockingConflictCount ?? 0,
        items: data.blockingConflictsPreview || [],
      });
    } else {
      setHeaderAlerts({ count: 0, items: [] });
    }
  }, [data, setHeaderAlerts]);

  const handleMonthChange = (next) => {
    setPeriod(next);
    setSelectedRosterId(null);
  };

  const handleGenerate = async (payload) => {
    setActionError(null);
    const res = await rostersApi.generate(payload);
    setPeriod({ year: res.roster.year, month: res.roster.month });
    setSelectedRosterId(res.roster.id);
    await refresh();
    return res;
  };

  const handleValidate = async (roster) => {
    setActionError(null);
    try {
      const val = await rostersApi.validate(roster.id, 'current');
      setActionFeedback(
        val.isValid
          ? `Validated "${roster.name}": Valid with 0 blocking conflicts.`
          : `Validated "${roster.name}": Invalid (${val.blockingConflictCount} blocking conflicts).`
      );
      await refresh();
    } catch (err) {
      setActionError(err?.message || 'Validation failed.');
    }
  };

  const handlePublish = async (roster) => {
    setActionError(null);
    try {
      await rostersApi.publish(roster.id, roster.revision);
      setActionFeedback(`Published "${roster.name}" (rev ${roster.revision}).`);
      await refresh();
    } catch (err) {
      setActionError(err?.message || 'Unable to publish roster.');
    }
  };

  const handleArchive = async (roster) => {
    setActionError(null);
    try {
      await rostersApi.archive(roster.id);
      setActionFeedback(`Archived "${roster.name}".`);
      if (selectedRosterId === roster.id) setSelectedRosterId(null);
      await refresh();
    } catch (err) {
      setActionError(err?.message || 'Unable to archive roster.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 lg:px-8">
      {/* Page Header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-content">
            Operations overview
          </h1>
          <p className="mt-1 text-[13.5px] text-content-secondary">
            Monitor workforce coverage and scheduling readiness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <MonthSelector
            year={period.year}
            month={period.month}
            onChange={handleMonthChange}
          />
          <button
            type="button"
            data-tour="generate-roster"
            onClick={() => setGenOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-brand px-4 text-[13.5px] font-medium text-white shadow-xs transition-colors hover:bg-brand-hover"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Generate roster</span>
          </button>
        </div>
      </div>

      {actionFeedback && (
        <div
          role="status"
          className="mb-4 flex items-center justify-between rounded-md border border-status-success/30 bg-status-success-bg px-3.5 py-2 text-xs text-status-success"
        >
          <span>{actionFeedback}</span>
          <button type="button" onClick={() => setActionFeedback(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between rounded-md border border-status-danger/30 bg-status-danger-bg px-3.5 py-2 text-xs text-status-danger"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {loading && !data ? (
        <LoadingState message="Loading operations overview…" />
      ) : error && !data ? (
        <ErrorState
          title="Could not load operations overview"
          message={error}
          onRetry={refresh}
        />
      ) : (
        <div className="space-y-5">
          <div data-tour="overview-metrics">
            <OverviewMetrics
              activeEmployees={data?.activeEmployees ?? 0}
              activeBrands={data?.activeBrands ?? 0}
              selectedRoster={data?.selectedRoster ?? null}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <CoverageTrendChart data={data?.dailyCoverageTrend ?? []} />
            </div>
            <div className="lg:col-span-4">
              <PodOverview pods={data?.podOverview ?? []} />
            </div>
          </div>

          <RecentRosterTable
            rosters={data?.recentRosters ?? []}
            onSelectRoster={(r) => {
              setPeriod({ year: r.year, month: r.month });
              setSelectedRosterId(r.id);
            }}
            onValidate={handleValidate}
            onPublish={handlePublish}
            onArchive={handleArchive}
          />
        </div>
      )}

      <GenerateRosterDialog
        open={genOpen}
        defaultYear={period.year}
        defaultMonth={period.month}
        onClose={() => setGenOpen(false)}
        onGenerate={handleGenerate}
      />
    </div>
  );
}
