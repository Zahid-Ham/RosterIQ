import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { computeProcessViewData } from '../utils/coverageUtils.js';
import { buildMonthDays } from '../utils/rosterUtils.js';
import { ProcessRosterView } from '../components/roster/views/ProcessRosterView.jsx';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverStub;

function makeFixtures() {
  const pods = [
    { id: 'pod_a', name: 'Pod A', active: true },
    { id: 'pod_b', name: 'Pod B', active: true },
  ];
  const calendars = [
    { id: 'cal_365', name: '365', workingWeekdays: [0, 1, 2, 3, 4, 5, 6], operatesOnPublicHolidays: true, dateOverrides: {} },
    { id: 'cal_sun_off', name: 'Sun Off', workingWeekdays: [0, 1, 2, 3, 4, 5], operatesOnPublicHolidays: false, dateOverrides: {} },
  ];
  const processes = [
    { id: 'proc_cs', code: 'CS', name: 'Customer Support', active: true },
    { id: 'proc_acc', code: 'ACC', name: 'Abandoned Cart', active: true },
  ];
  const brands = [
    { id: 'brd_a', brandCode: 'BRD01', name: 'Brand A', podId: 'pod_a', defaultCalendarId: 'cal_365', active: true },
    { id: 'brd_b', brandCode: 'BRD02', name: 'Brand B', podId: 'pod_b', defaultCalendarId: 'cal_sun_off', active: true },
  ];
  const employees = [
    { id: 'emp_01', employeeCode: 'EMP001', fullName: 'Aarav Mehta', podId: 'pod_a', active: true },
    { id: 'emp_02', employeeCode: 'EMP002', fullName: 'Diya Sharma', podId: 'pod_b', active: true },
  ];
  const brandProcesses = [
    { id: 'bp_a', brandId: 'brd_a', processId: 'proc_cs', minimumStaff: 2, effortMinutes: 180, active: true },
    { id: 'bp_b', brandId: 'brd_b', processId: 'proc_cs', minimumStaff: 2, effortMinutes: 150, active: true },
  ];
  // Overstaffing scenario: Brand A requires 2 & has 3 assigned; Brand B requires 2 & has 1 assigned.
  const coverage = [
    { id: 'c1', brandProcessId: 'bp_a', date: '2026-12-01', operating: true, requiredStaff: 2, actualStaff: 3, assignedEmployeeIds: ['emp_01', 'emp_02', 'emp_03'] },
    { id: 'c2', brandProcessId: 'bp_b', date: '2026-12-01', operating: true, requiredStaff: 2, actualStaff: 1, assignedEmployeeIds: ['emp_02'] },
  ];
  const conflicts = [
    {
      id: 'cnf_1',
      date: '2026-12-01',
      blocking: true,
      brandIds: ['brd_b'],
      brandProcessIds: ['bp_b'],
      employeeIds: ['emp_02'],
      title: 'Insufficient staffing: Brand B CS',
      description: 'Needs 2, assigned 1.',
    },
  ];
  return { pods, calendars, processes, brands, employees, brandProcesses, coverage, conflicts };
}

describe('computeProcessViewData', () => {
  it('ensures overstaffing on Brand A cannot mask understaffing on Brand B (75% coverage, shortfall 1)', () => {
    const f = makeFixtures();
    const data = computeProcessViewData({
      processId: 'proc_cs',
      processes: f.processes,
      brands: f.brands,
      podsById: new Map(f.pods.map((x) => [x.id, x])),
      employees: f.employees,
      brandProcesses: f.brandProcesses,
      calendars: f.calendars,
      coverage: f.coverage,
      conflicts: f.conflicts,
      dayColumns: buildMonthDays(2026, 12).slice(0, 1),
    });

    expect(data.activeBrandCount).toBe(2);
    expect(data.operatingRuleSummary).toBe('Vary by brand');
    expect(data.effortSummary).toBe('150–180 min');
    expect(data.totalRequired).toBe(4);
    expect(data.totalAssigned).toBe(4);   // raw = 3 + 1
    expect(data.totalFulfilled).toBe(3);  // capped = min(3,2) + min(1,2) = 2 + 1
    expect(data.totalShortfall).toBe(1);
    expect(data.coveragePct).toBe(75);
    expect(data.shortages).toHaveLength(1);
    expect(data.shortages[0].brandCode).toBe('BRD02');
    expect(data.blockingConflicts).toHaveLength(1);
  });
});

describe('ProcessRosterView', () => {
  it('renders cross-brand matrix, shortages table, opens detail dialog, and switches process', async () => {
    const f = makeFixtures();
    const onSelectProcess = vi.fn();

    render(
      <ProcessRosterView
        year={2026}
        month={12}
        activeRoster={{ id: 'r1', revision: 1, lifecycleStatus: 'draft' }}
        selectedProcessId="proc_cs"
        onSelectProcess={onSelectProcess}
        resources={f}
        dayColumns={buildMonthDays(2026, 12).slice(0, 1)}
        coverage={f.coverage}
        conflicts={f.conflicts}
        holidayDates={new Set()}
        podsById={new Map(f.pods.map((x) => [x.id, x]))}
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
      />
    );

    expect(screen.getByText('Vary by brand')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('Staffing shortages (1)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Publish roster/i })).toBeDisabled();

    // Coverage state filter: Fully covered shows only Brand A
    fireEvent.change(screen.getByLabelText('Filter by coverage state'), {
      target: { value: 'covered' },
    });
    expect(screen.getByText(/BRD01 – Brand A/i)).toBeInTheDocument();
    expect(screen.queryByRole('gridcell', { name: /BRD02/i })).not.toBeInTheDocument();

    // Click shortage row to open CoverageDetailDialog
    fireEvent.click(screen.getByText('Dec 2026', { exact: false }));
    fireEvent.click(screen.getByText('1 December 2026'));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/Insufficient staffing: Brand B CS/i)).toBeInTheDocument();
    });

    // Switch process
    fireEvent.change(screen.getByLabelText('Process'), { target: { value: 'proc_acc' } });
    expect(onSelectProcess).toHaveBeenCalledWith('proc_acc');
  });
});
