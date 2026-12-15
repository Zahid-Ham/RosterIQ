import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { EmployeesPage } from './EmployeesPage.jsx';
import {
  computeEmployeeDirectoryMetrics,
  computeEmployeeMonthSummary,
  filterEmployees,
} from '../utils/employeeManagementUtils.js';

describe('employeeManagementUtils', () => {
  it('computes distinct leave counts and keeps active employment separate from leave', () => {
    const employees = [
      { id: 'e1', active: true, employmentStatus: 'active' },
      { id: 'e2', active: true, employmentStatus: 'active' },
      { id: 'e3', active: false, employmentStatus: 'inactive' },
    ];
    const allocations = [
      { employeeId: 'e1', active: true, effectiveFrom: '2026-12-01' },
    ];
    const absences = [
      { employeeId: 'e1', absenceType: 'leave', status: 'approved', startDate: '2026-12-02', endDate: '2026-12-04' },
      { employeeId: 'e1', absenceType: 'leave', status: 'approved', startDate: '2026-12-10', endDate: '2026-12-10' },
      { employeeId: 'e2', absenceType: 'unavailable', status: 'approved', startDate: '2026-12-05', endDate: '2026-12-05' },
    ];
    const m = computeEmployeeDirectoryMetrics({ employees, allocations, absences, year: 2026, month: 12 });
    expect(m.totalEmployees).toBe(2);
    expect(m.activeEmployees).toBe(2);
    expect(m.onLeaveCount).toBe(1);
    expect(m.unavailabilityRecords).toBe(1);
    expect(m.allocationCoveragePct).toBe(50);
  });

  it('computes monthly utilization without clamping overload', () => {
    const days = [
      { status: 'W', dailyCapacityMinutes: 480, totalAssignedMinutes: 540 },
      { status: 'O', dailyCapacityMinutes: 480, totalAssignedMinutes: 0 },
    ];
    const summary = computeEmployeeMonthSummary(days);
    expect(summary.workingDays).toBe(1);
    expect(summary.weeklyOffs).toBe(1);
    expect(summary.utilizationPct).toBe(112.5);
    expect(summary.isOverloaded).toBe(true);
  });

  it('filters employees by search, pod, and role', () => {
    const emps = [
      { id: 'e1', fullName: 'Aarav Mehta', employeeCode: 'EMP001', podId: 'pod_a', designation: 'Lead', active: true },
      { id: 'e2', fullName: 'Sneha Patil', employeeCode: 'EMP002', podId: 'pod_b', designation: 'Agent', active: true },
    ];
    expect(filterEmployees(emps, { search: 'Sneha' })).toHaveLength(1);
    expect(filterEmployees(emps, { podId: 'pod_a' })).toHaveLength(1);
    expect(filterEmployees(emps, { role: 'Agent' })).toHaveLength(1);
  });
});

describe('EmployeesPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders master-detail directory, profile tabs, and switches tabs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        let body = { items: [], total: 0 };
        if (u.includes('/pods')) body = { items: [{ id: 'pod_a', name: 'Pod A', leadEmployeeId: 'emp_01' }], total: 1 };
        else if (u.includes('/calendars')) body = { items: [{ id: 'cal_no_hol', name: 'Except Holidays' }], total: 1 };
        else if (u.includes('/brands')) body = { items: [{ id: 'brd_1', brandCode: 'BRD-01', name: 'UrbanCart' }] };
        else if (u.includes('/processes')) body = { items: [{ id: 'prc_cs', code: 'CS', name: 'Customer Support' }] };
        else if (u.includes('/brand-processes')) body = { items: [{ id: 'bp_1', brandId: 'brd_1', processId: 'prc_cs', effortMinutes: 180, assignmentMode: 'flexible' }] };
        else if (u.includes('/allocations')) body = { items: [{ id: 'alc_1', employeeId: 'emp_01', brandProcessId: 'bp_1', allocationType: 'primary', effectiveFrom: '2026-12-01', active: true }] };
        else if (u.includes('/employees')) {
          body = {
            items: [
              {
                id: 'emp_01',
                employeeCode: 'EMP001',
                fullName: 'Aarav Mehta',
                email: 'aarav.mehta@demo.rosteriq.local',
                designation: 'Agent',
                podId: 'pod_a',
                skills: ['CS', 'ACC'],
                dailyCapacityMinutes: 480,
                weeklyOffCount: 1,
                preferredWeeklyOffDays: [6],
                worksOnPublicHolidays: true,
                active: true,
              },
            ],
            total: 1,
          };
        }
        return { ok: true, headers: { get: () => 'application/json' }, json: async () => body };
      })
    );

    render(
      <MemoryRouter initialEntries={['/app/employees']}>
        <Routes>
          <Route path="/app/employees" element={<EmployeesPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Employee Management' })).toBeInTheDocument();
      expect(screen.getAllByText('Aarav Mehta').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('EMP001').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Basic information/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Preferences/i }));
    await waitFor(() => {
      expect(screen.getByText('Mandatory constraints')).toBeInTheDocument();
      expect(screen.getByText('Scheduling preferences')).toBeInTheDocument();
    });
  });

  it('shows error state when API fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Backend unreachable')));

    render(
      <MemoryRouter initialEntries={['/app/employees']}>
        <Routes>
          <Route path="/app/employees" element={<EmployeesPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Could not load employees')).toBeInTheDocument();
      expect(screen.getByText('Backend unreachable')).toBeInTheDocument();
    });
  });
});
