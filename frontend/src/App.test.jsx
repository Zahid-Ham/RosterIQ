import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { App } from './App.jsx';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverStub;

describe('RosterIQ App shell smoke tests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders navigation and shows connected status when backend health returns ok', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/health')) {
          return {
            ok: true,
            headers: { get: () => 'application/json' },
            json: async () => ({
              status: 'ok',
              service: 'rosteriq-api',
              version: '0.1.0',
              environment: 'development',
              repository: 'in_memory',
            }),
          };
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
            podOverview: [],
            recentRosters: [],
            blockingConflictsPreview: [],
          }),
        };
      })
    );

    render(<App />);

    expect(screen.getByRole('link', { name: 'Roster Planner' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Coverage' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Conflict Center' })).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.getByText('API Connected')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Operations overview' })).toBeInTheDocument();
      },
      { timeout: 10000 }
    );
  }, 15000);

  it('gracefully shows unavailable state when backend health fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('API Unavailable')).toBeInTheDocument();
    });
  });
});
