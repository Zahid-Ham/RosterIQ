import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { OverviewPage } from './OverviewPage.jsx';

// Recharts ResizeObserver stub for jsdom
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverStub;

function renderOverview() {
  return render(
    <MemoryRouter initialEntries={['/app']}>
      <Routes>
        <Route
          path="/app"
          element={<Outlet context={{ setHeaderAlerts: vi.fn() }} />}
        >
          <Route index element={<OverviewPage />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('OverviewPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders no-roster empty state with real employee and brand counts', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/demo/initialize')) {
          return { ok: true, headers: { get: () => 'application/json' }, json: async () => ({}) };
        }
        return {
          ok: true,
          headers: { get: () => 'application/json' },
          json: async () => ({
            year: 2026,
            month: 12,
            activeEmployees: 32,
            activeBrands: 25,
            selectedRoster: null,
            dailyCoverageTrend: [],
            podOverview: [
              { id: 'pod_a', name: 'Pod A', employeeCount: 11, coveragePercentage: null },
              { id: 'pod_b', name: 'Pod B', employeeCount: 11, coveragePercentage: null },
              { id: 'pod_c', name: 'Pod C', employeeCount: 10, coveragePercentage: null },
            ],
            recentRosters: [],
            blockingConflictsPreview: [],
          }),
        };
      })
    );

    renderOverview();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Operations overview' })).toBeInTheDocument();
      expect(screen.getByText('32')).toBeInTheDocument();
      expect(screen.getByText('25')).toBeInTheDocument();
      expect(screen.getByText('Not generated')).toBeInTheDocument();
      expect(screen.getByText('Pod A')).toBeInTheDocument();
    });
  });

  it('renders actual feasible roster metrics and recent activity row', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/demo/initialize')) {
          return { ok: true, headers: { get: () => 'application/json' }, json: async () => ({}) };
        }
        const roster = {
          id: 'ros_1',
          name: 'Monthly operations roster',
          month: 12,
          year: 2026,
          revision: 1,
          solverStatus: 'feasible',
          validationStatus: 'valid',
          lifecycleStatus: 'draft',
          isStale: false,
          blockingConflictCount: 0,
          warningConflictCount: 34,
          updatedAt: '2026-12-12T14:32:00Z',
          metrics: { coveragePercentage: 100 },
        };
        return {
          ok: true,
          headers: { get: () => 'application/json' },
          json: async () => ({
            year: 2026,
            month: 12,
            activeEmployees: 32,
            activeBrands: 25,
            selectedRoster: roster,
            dailyCoverageTrend: [
              { date: '2026-12-01', requiredStaff: 36, fulfilledStaff: 36, shortfall: 0, coveragePercentage: 100 },
            ],
            podOverview: [
              { id: 'pod_a', name: 'Pod A', employeeCount: 11, coveragePercentage: 100 },
            ],
            recentRosters: [roster],
            blockingConflictsPreview: [],
          }),
        };
      })
    );

    renderOverview();

    await waitFor(() => {
      expect(screen.getByText('Monthly operations roster')).toBeInTheDocument();
      expect(screen.getByText('Feasible')).toBeInTheDocument();
      expect(screen.getByText('Valid')).toBeInTheDocument();
      expect(screen.getByText('Draft')).toBeInTheDocument();
    });
  });

  it('shows error state when overview API fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('API offline')));

    renderOverview();

    await waitFor(() => {
      expect(screen.getByText('Could not load operations overview')).toBeInTheDocument();
    });
  });
});
