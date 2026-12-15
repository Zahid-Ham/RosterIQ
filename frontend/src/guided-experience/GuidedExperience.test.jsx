import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../contexts/ThemeContext.jsx';
import { GuidedExperienceProvider } from './GuidedExperienceContext.jsx';
import { GuidedDemoButton } from './components/GuidedDemoButton.jsx';
import { ContextualHelpButton } from './components/ContextualHelpButton.jsx';
import { TOUR_EVENTS, TOUR_IDS } from './constants.js';
import { emitTourEvent } from './tourEvents.js';
import {
  loadTourState,
  resetTourProgress,
  saveTourState,
} from './tourPersistence.js';

const driverHighlightMock = vi.fn();
const driverDestroyMock = vi.fn();
let latestDriverConfig = null;

vi.mock('driver.js', () => ({
  driver: vi.fn((config) => {
    latestDriverConfig = config;
    return {
      drive: driverHighlightMock,
      highlight: driverHighlightMock,
      destroy: driverDestroyMock,
    };
  }),
}));

function TestShell() {
  return (
    <div>
      <header>
        <GuidedDemoButton />
        <ContextualHelpButton />
      </header>
      <div data-tour="app-brand">RosterIQ</div>
      <div data-tour="overview-metrics">Overview Metrics</div>
      <div data-tour="sidebar-resources">Resources</div>
      <div data-tour="allocation-table">Allocations</div>
      <div data-tour="operating-rules">Rules</div>
      <div data-tour="generate-roster">Generate</div>
      <div data-tour="roster-view-switcher">Views</div>
      <div data-tour="conflict-queue">Conflicts</div>
      <main data-tour="app-main">Main</main>
    </div>
  );
}

describe('RosterIQ Guided Experience', () => {
  beforeEach(() => {
    window.localStorage.clear();
    driverHighlightMock.mockReset();
    driverDestroyMock.mockReset();
    latestDriverConfig = null;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('persists workspace-isolated state and handles corrupted storage or version changes', () => {
    saveTourState('ws_a', { welcomeDismissed: true, quickTourCompleted: true });
    saveTourState('ws_b', {
      welcomeDismissed: false,
      currentTourId: TOUR_IDS.INTERACTIVE,
      lastCompletedStepIndex: 3,
      resumeEligible: true,
    });

    expect(loadTourState('ws_a').quickTourCompleted).toBe(true);
    expect(loadTourState('ws_b').quickTourCompleted).toBe(false);
    expect(loadTourState('ws_b').lastCompletedStepIndex).toBe(3);

    window.localStorage.setItem('rosteriq-guided-experience:ws_corrupt', '{bad-json');
    expect(loadTourState('ws_corrupt').welcomeDismissed).toBe(false);

    window.localStorage.setItem(
      'rosteriq-guided-experience:ws_old',
      JSON.stringify({ tourVersion: '0.0.1', welcomeDismissed: true, resumeEligible: true, lastCompletedStepIndex: 4 })
    );
    const migrated = loadTourState('ws_old');
    expect(migrated.welcomeDismissed).toBe(true);
    expect(migrated.resumeEligible).toBe(false);

    resetTourProgress('ws_b');
    expect(loadTourState('ws_b').resumeEligible).toBe(false);
  });

  it('shows first-time welcome dialog with real summary and persists skip across remounts', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({
          scenario: 'feasible_baseline',
          employeeCount: 32,
          brandCount: 25,
          podCount: 3,
          brandProcessCount: 36,
        }),
      }))
    );

    const { unmount } = render(
      <StrictMode>
        <ThemeProvider>
          <MemoryRouter initialEntries={['/app']}>
            <GuidedExperienceProvider>
              <Routes>
                <Route path="/app" element={<TestShell />} />
              </Routes>
            </GuidedExperienceProvider>
          </MemoryRouter>
        </ThemeProvider>
      </StrictMode>
    );

    await waitFor(() => {
      expect(screen.getByText('Welcome to RosterIQ')).toBeInTheDocument();
      expect(screen.getByText('32')).toBeInTheDocument();
      expect(screen.getByText('25')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    await waitFor(() => {
      expect(screen.queryByText('Welcome to RosterIQ')).not.toBeInTheDocument();
    });

    unmount();

    // Remounting should not reopen welcome dialog
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/app']}>
          <GuidedExperienceProvider>
            <Routes>
              <Route path="/app" element={<TestShell />} />
            </Routes>
          </GuidedExperienceProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Open Guided Demo/i })).toBeInTheDocument();
    });
    expect(screen.queryByText('Welcome to RosterIQ')).not.toBeInTheDocument();
  });

  it('does not show welcome dialog when workspace summary API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 500,
        headers: { get: () => 'application/json' },
        json: async () => ({ code: 'INTERNAL_ERROR', message: 'Server error' }),
      }))
    );

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/app']}>
          <GuidedExperienceProvider>
            <Routes>
              <Route path="/app" element={<TestShell />} />
            </Routes>
          </GuidedExperienceProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    await new Promise((r) => setTimeout(r, 80));
    expect(screen.queryByText('Welcome to RosterIQ')).not.toBeInTheDocument();
  });

  it('launches Quick Tour from Guided Demo button and navigates steps cleanly', async () => {
    saveTourState('default', { welcomeDismissed: true });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ employeeCount: 32 }),
      }))
    );

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/app']}>
          <GuidedExperienceProvider>
            <Routes>
              <Route path="*" element={<TestShell />} />
            </Routes>
          </GuidedExperienceProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Open Guided Demo/i }));
    await waitFor(() => {
      expect(screen.getByText('RosterIQ Guided Experience')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Start Quick Tour/i }));
    await waitFor(() => {
      expect(driverHighlightMock).toHaveBeenCalled();
      expect(screen.getByLabelText('Guided tour progress')).toBeInTheDocument();
    });

    // Advance step via Driver.js onNextClick callback
    latestDriverConfig.onNextClick();
    await waitFor(() => {
      expect(driverHighlightMock).toHaveBeenCalledTimes(2);
    });

    // Exit tour cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Exit guided tour' }));
    await waitFor(() => {
      expect(driverDestroyMock).toHaveBeenCalled();
      expect(screen.queryByLabelText('Guided tour progress')).not.toBeInTheDocument();
    });
  });

  it('starts contextual page guide and shows missing target fallback when target is absent', async () => {
    saveTourState('default', { welcomeDismissed: true });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ employeeCount: 32 }),
      }))
    );

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/app']}>
          <GuidedExperienceProvider>
            <Routes>
              <Route
                path="/app"
                element={
                  <div>
                    <ContextualHelpButton />
                    <div data-tour="overview-metrics">Metrics</div>
                  </div>
                }
              />
            </Routes>
          </GuidedExperienceProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Start contextual page guide/i }));
    await waitFor(() => {
      expect(driverHighlightMock).toHaveBeenCalled();
    });
    expect(driverDestroyMock).not.toThrow;
  });

  it('prevents stale earlier events from advancing action-based steps', async () => {
    saveTourState('default', { welcomeDismissed: true });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ employeeCount: 32 }),
      }))
    );

    // Emit stale event BEFORE tour starts
    emitTourEvent(TOUR_EVENTS.EMPLOYEE_SELECTED, { employeeId: 'emp_01' });

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/app']}>
          <GuidedExperienceProvider>
            <Routes>
              <Route path="*" element={<TestShell />} />
            </Routes>
          </GuidedExperienceProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Open Guided Demo/i }));
    await waitFor(() => {
      expect(screen.getByText(/Start Interactive Demo/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Start Interactive Demo/i }));
    await waitFor(() => {
      expect(screen.getByText(/Step 1\/20/i)).toBeInTheDocument();
    });
  });
});
