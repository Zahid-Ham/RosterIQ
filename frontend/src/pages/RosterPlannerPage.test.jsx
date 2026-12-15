import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { RosterPlannerPage } from './RosterPlannerPage.jsx';
import { buildMonthDays } from '../utils/rosterUtils.js';

function mockApi(rosterList = [], daysList = []) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url) => {
      const s = String(url);
      const ok = (json) => ({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => json,
      });
      if (s.includes('/demo/initialize')) return ok({});
      if (s.includes('/employees')) {
        return ok({
          items: [
            { id: 'emp_01', employeeCode: 'EMP001', fullName: 'Aarav Mehta', designation: 'Pod Lead', podId: 'pod_a', active: true },
            { id: 'emp_02', employeeCode: 'EMP002', fullName: 'Diya Sharma', designation: 'Specialist', podId: 'pod_b', active: true },
          ],
          total: 2,
        });
      }
      if (s.includes('/pods')) return ok({ items: [{ id: 'pod_a', name: 'Pod A' }, { id: 'pod_b', name: 'Pod B' }], total: 2 });
      if (s.includes('/brands')) return ok({ items: [{ id: 'brd_01', name: 'Kaveri Botanics' }], total: 1 });
      if (s.includes('/processes')) return ok({ items: [{ id: 'proc_cs', name: 'Customer Support', code: 'CS' }], total: 1 });
      if (s.includes('/brand-processes')) return ok({ items: [{ id: 'bp_01', brandId: 'brd_01', processId: 'proc_cs', effortMinutes: 180 }], total: 1 });
      if (s.includes('/allocations')) {
        return ok({
          items: [{ id: 'alc_1', employeeId: 'emp_01', brandProcessId: 'bp_01', allocationType: 'primary', effectiveFrom: '2026-01-01', active: true }],
          total: 1,
        });
      }
      if (s.includes('/holidays')) return ok({ items: [{ id: 'h1', date: '2026-12-25', name: 'Christmas' }], total: 1 });
      if (s.includes('/days')) return ok({ items: daysList, total: daysList.length });
      if (s.includes('/coverage')) return ok({ items: [], total: 0 });
      if (s.includes('/conflicts')) return ok({ items: [], total: 0 });
      if (s.includes('/revisions')) return ok([]);
      if (s.includes('/rosters')) return ok({ items: rosterList, total: rosterList.length });
      return ok({});
    })
  );
}

describe('rosterUtils calendar generation', () => {
  it('handles normal February, leap-year February, 30-day and 31-day months', () => {
    expect(buildMonthDays(2025, 2)).toHaveLength(28);
    expect(buildMonthDays(2024, 2)).toHaveLength(29);
    expect(buildMonthDays(2026, 4)).toHaveLength(30);
    expect(buildMonthDays(2026, 12)).toHaveLength(31);
  });
});

describe('RosterPlannerPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders empty state when no roster exists for selected month', async () => {
    mockApi([], []);
    render(
      <MemoryRouter initialEntries={['/app/rosters?year=2026&month=12']}>
        <Routes>
          <Route path="/app/rosters" element={<RosterPlannerPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('No roster generated for this month')).toBeInTheDocument();
    });
  });

  it('renders Company View grid, legend, search filter, and opens cell details', async () => {
    const roster = {
      id: 'ros_1',
      name: 'Monthly operations roster',
      month: 12,
      year: 2026,
      revision: 1,
      lifecycleStatus: 'draft',
      solverStatus: 'feasible',
      validationStatus: 'valid',
      isStale: false,
      blockingConflictCount: 0,
      warningConflictCount: 2,
      metrics: {
        coveragePercentage: 100,
        totalRequiredStaffingUnits: 500,
        totalFulfilledStaffingUnits: 500,
        primaryAssignments: 480,
        backupAssignments: 20,
      },
    };
    const days = [
      {
        id: 'd1',
        rosterId: 'ros_1',
        revision: 1,
        employeeId: 'emp_01',
        date: '2026-12-01',
        status: 'W',
        assignments: [
          {
            employeeId: 'emp_01',
            brandId: 'brd_01',
            processId: 'proc_cs',
            brandProcessId: 'bp_01',
            allocationId: 'alc_1',
            allocationType: 'primary',
            effortMinutes: 180,
            assignmentMode: 'flexible',
          },
        ],
        totalAssignedMinutes: 180,
        dailyCapacityMinutes: 480,
        remainingCapacityMinutes: 300,
        locked: false,
      },
      {
        id: 'd2',
        rosterId: 'ros_1',
        revision: 1,
        employeeId: 'emp_02',
        date: '2026-12-01',
        status: 'L',
        assignments: [],
        totalAssignedMinutes: 0,
        dailyCapacityMinutes: 480,
        remainingCapacityMinutes: 480,
        locked: false,
      },
    ];
    mockApi([roster], days);

    render(
      <MemoryRouter initialEntries={['/app/rosters?year=2026&month=12&rosterId=ros_1']}>
        <Routes>
          <Route path="/app/rosters" element={<RosterPlannerPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: 'Monthly Roster Planner' })).toBeInTheDocument();
        expect(screen.getByText('Aarav Mehta')).toBeInTheDocument();
        expect(screen.getByText('Diya Sharma')).toBeInTheDocument();
        expect(screen.getByText('Legend')).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    // Search filter hides non-matching employee
    fireEvent.change(screen.getByPlaceholderText('Search employees...'), {
      target: { value: 'Aarav' },
    });
    expect(screen.getByText('Aarav Mehta')).toBeInTheDocument();
    expect(screen.queryByText('Diya Sharma')).not.toBeInTheDocument();

    // Click cell to open detail dialog
    const cellBtn = screen.getByRole('button', { name: /Aarav Mehta, 1 December 2026, Working/i });
    fireEvent.click(cellBtn);
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/Kaveri Botanics — Customer Support/i)).toBeInTheDocument();
    });
  }, 15000);
});
