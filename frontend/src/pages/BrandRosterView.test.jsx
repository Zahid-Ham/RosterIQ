import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { computeBrandViewData, summarizeCalendarRule } from '../utils/coverageUtils.js';
import { buildMonthDays, indexCellConflicts, indexRosterDays } from '../utils/rosterUtils.js';
import { BrandRosterView } from '../components/roster/views/BrandRosterView.jsx';

function makeFixtures() {
  const pods = [{ id: 'pod_a', name: 'Pod A', active: true }];
  const calendars = [
    { id: 'cal_365', name: '365 Days', workingWeekdays: [0, 1, 2, 3, 4, 5, 6], operatesOnPublicHolidays: true, dateOverrides: {} },
    { id: 'cal_sun_off', name: 'Sun & Hol Off', workingWeekdays: [0, 1, 2, 3, 4, 5], operatesOnPublicHolidays: false, dateOverrides: {} },
  ];
  const brands = [
    { id: 'brd_01', brandCode: 'BRD01', name: 'Kaveri Botanics', podId: 'pod_a', defaultCalendarId: 'cal_365', active: true },
    { id: 'brd_02', brandCode: 'BRD02', name: 'Vayu Activewear', podId: 'pod_a', defaultCalendarId: 'cal_sun_off', active: true },
  ];
  const employees = [
    { id: 'emp_01', employeeCode: 'EMP001', fullName: 'Aarav Mehta', podId: 'pod_a', dailyCapacityMinutes: 480, active: true },
    { id: 'emp_02', employeeCode: 'EMP002', fullName: 'Diya Sharma', podId: 'pod_a', dailyCapacityMinutes: 480, active: true },
    { id: 'emp_03', employeeCode: 'EMP003', fullName: 'Rohan Kapoor', podId: 'pod_a', dailyCapacityMinutes: 480, active: true },
  ];
  const processes = [
    { id: 'proc_cs', code: 'CS', name: 'Customer Support', active: true },
    { id: 'proc_ndr', code: 'NDR', name: 'Non-Delivery Report', active: true },
  ];
  const brandProcesses = [
    { id: 'bp_cs', brandId: 'brd_01', processId: 'proc_cs', minimumStaff: 2, effortMinutes: 180, calendarOverrideId: null, weekdayStaffOverrides: {}, dateStaffOverrides: { '2026-12-01': 2 }, assignmentMode: 'flexible', active: true },
    { id: 'bp_ndr', brandId: 'brd_01', processId: 'proc_ndr', minimumStaff: 1, effortMinutes: 120, calendarOverrideId: 'cal_sun_off', weekdayStaffOverrides: {}, dateStaffOverrides: {}, assignmentMode: 'flexible', active: true },
  ];
  const allocations = [
    { id: 'a1', employeeId: 'emp_01', brandProcessId: 'bp_cs', allocationType: 'primary', effectiveFrom: '2026-01-01', active: true },
    // emp_01 is backup on NDR -> should compute role 'Mixed' while counting as 1 distinct primary resource!
    { id: 'a2', employeeId: 'emp_01', brandProcessId: 'bp_ndr', allocationType: 'backup', effectiveFrom: '2026-01-01', active: true },
    { id: 'a3', employeeId: 'emp_02', brandProcessId: 'bp_cs', allocationType: 'backup', effectiveFrom: '2026-01-01', active: true },
    { id: 'a4', employeeId: 'emp_03', brandProcessId: 'bp_ndr', allocationType: 'primary', effectiveFrom: '2026-01-01', active: true },
  ];
  const days = [
    {
      id: 'd1', employeeId: 'emp_01', date: '2026-12-01', status: 'W',
      assignments: [{ brandId: 'brd_01', brandProcessId: 'bp_cs', effortMinutes: 180 }],
      totalAssignedMinutes: 180, dailyCapacityMinutes: 480, remainingCapacityMinutes: 300,
    },
    {
      id: 'd2', employeeId: 'emp_02', date: '2026-12-01', status: 'W',
      assignments: [], // Unscheduled backup -> MUST show 0 min!
      totalAssignedMinutes: 0, dailyCapacityMinutes: 480, remainingCapacityMinutes: 480,
    },
    {
      id: 'd3', employeeId: 'emp_03', date: '2026-12-01', status: 'L',
      assignments: [], totalAssignedMinutes: 0, dailyCapacityMinutes: 480, remainingCapacityMinutes: 480,
    },
  ];
  const coverage = [
    { id: 'c1', brandProcessId: 'bp_cs', date: '2026-12-01', operating: true, requiredStaff: 2, actualStaff: 1, assignedEmployeeIds: ['emp_01'] },
    { id: 'c2', brandProcessId: 'bp_cs', date: '2026-12-02', operating: true, requiredStaff: 2, actualStaff: 3, assignedEmployeeIds: ['emp_01', 'emp_02', 'emp_03'] }, // overstaffed capped at 100%
    { id: 'c3', brandProcessId: 'bp_ndr', date: '2026-12-01', operating: false, requiredStaff: 0, actualStaff: 0, assignedEmployeeIds: [] },
    // 2026-12-02 missing for bp_ndr -> unknown '?'
  ];
  const conflicts = [
    { id: 'cnf_1', date: '2026-12-01', blocking: true, brandIds: ['brd_01'], brandProcessIds: ['bp_cs'], employeeIds: ['emp_01'], title: 'Insufficient staffing', description: 'Needs 2, assigned 1.' },
  ];
  return { pods, calendars, brands, employees, processes, brandProcesses, allocations, days, coverage, conflicts };
}

describe('summarizeCalendarRule & computeBrandViewData', () => {
  it('summarizes operating calendar rules accurately', () => {
    const f = makeFixtures();
    expect(summarizeCalendarRule(f.calendars[0]).summaryLabel).toBe('Daily (including holidays)');
    expect(summarizeCalendarRule(f.calendars[1]).holidayPolicyLabel).toBe('Closed on public holidays');
  });

  it('computes Mixed role, caps overstaffing at 100%, shows 0 min for unscheduled backup, and detects mixed calendars', () => {
    const f = makeFixtures();
    const data = computeBrandViewData({
      brandId: 'brd_01',
      brands: f.brands,
      podsById: new Map(f.pods.map((x) => [x.id, x])),
      employees: f.employees,
      processesById: new Map(f.processes.map((x) => [x.id, x])),
      brandProcesses: f.brandProcesses,
      allocations: f.allocations,
      calendars: f.calendars,
      coverage: f.coverage,
      conflicts: f.conflicts,
      dayMap: indexRosterDays(f.days),
      dayColumns: buildMonthDays(2026, 12).slice(0, 2),
      selectedDate: '2026-12-01',
    });

    expect(data.operatingRuleSummary).toBe('Mixed process-specific rules');
    expect(data.primaryCount).toBe(2); // emp_01 + emp_03
    expect(data.backupCount).toBe(1);  // emp_02
    expect(data.totalRequired).toBe(4);
    expect(data.totalFulfilled).toBe(3); // min(1,2) + min(3,2) = 1 + 2 = 3
    expect(data.totalAssigned).toBe(4);  // raw = 1 + 3
    expect(data.coveragePct).toBe(75);   // 3 / 4 = 75%

    const emp1 = data.resources.find((r) => r.employee.id === 'emp_01');
    expect(emp1.role).toBe('Mixed');
    expect(emp1.brandEffortMinutes).toBe(180);

    const emp2 = data.resources.find((r) => r.employee.id === 'emp_02');
    expect(emp2.role).toBe('Backup');
    expect(emp2.brandEffortMinutes).toBe(0);
  });
});

describe('BrandRosterView', () => {
  it('renders ratio grid, opens coverage detail and operating rule dialogs, and switches brands', async () => {
    const f = makeFixtures();
    const onSelectBrand = vi.fn();

    render(
      <MemoryRouter>
        <BrandRosterView
          year={2026}
          month={12}
          activeRoster={{ id: 'r1', revision: 1, lifecycleStatus: 'draft' }}
          selectedBrandId="brd_01"
          onSelectBrand={onSelectBrand}
          resources={f}
          dayColumns={buildMonthDays(2026, 12).slice(0, 2)}
          dayMap={indexRosterDays(f.days)}
          coverage={f.coverage}
          conflicts={f.conflicts}
          conflictMap={indexCellConflicts(f.conflicts)}
          holidayDates={new Set()}
          podsById={new Map(f.pods.map((x) => [x.id, x]))}
          processesById={new Map(f.processes.map((x) => [x.id, x]))}
          employeesById={new Map(f.employees.map((x) => [x.id, x]))}
          isReadOnly={false}
          canPublish={false}
          publishDisabledReason="Blocking conflicts remain"
          validating={false}
          publishing={false}
          onValidate={vi.fn()}
          onPublish={vi.fn()}
          onOpenGenerate={vi.fn()}
          onOpenRevisions={vi.fn()}
          onOpenArchive={vi.fn()}
          onSelectCell={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Mixed process-specific rules')).toBeInTheDocument();
    expect(screen.getByText('Assigned resources (BRD01)')).toBeInTheDocument();
    expect(screen.getByText('Operating rules (BRD01)')).toBeInTheDocument();
    expect(screen.getByText('Mixed')).toBeInTheDocument();
    expect(screen.getAllByText('0 min')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Publish roster/i })).toBeDisabled();

    // Click 1/2 partial coverage cell to open CoverageDetailDialog
    fireEvent.click(screen.getByRole('button', { name: /Kaveri Botanics, Customer Support, 2026-12-01/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/Insufficient staffing/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // Click Operating Rule row to inspect precedence & Working Rules link
    fireEvent.click(screen.getByText('Closed on public holidays'));
    await waitFor(() => {
      expect(screen.getByText(/Manage rules in Working Rules/i)).toBeInTheDocument();
    });

    // Switch brand
    fireEvent.change(screen.getByLabelText('Brand'), { target: { value: 'brd_02' } });
    expect(onSelectBrand).toHaveBeenCalledWith('brd_02');
  });
});
