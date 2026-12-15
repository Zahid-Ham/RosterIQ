import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import {
  buildMonthlyCalendarWeeks,
  computeEmployeeViewData,
  formatDuration,
} from '../utils/employeeRosterUtils.js';
import { buildMonthDays, indexCellConflicts, indexRosterDays } from '../utils/rosterUtils.js';
import { EmployeeRosterView } from '../components/roster/views/EmployeeRosterView.jsx';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverStub;

function makeFixtures() {
  const pods = [{ id: 'pod_a', name: 'Pod A', leadEmployeeId: 'emp_01', active: true }];
  const employees = [
    {
      id: 'emp_01', employeeCode: 'EMP001', fullName: 'Aarav Mehta',
      designation: 'Pod Lead', podId: 'pod_a', dailyCapacityMinutes: 480,
      weeklyOffCount: 1, preferredWeeklyOffDays: [6], skills: ['CS', 'ACC'],
      worksOnPublicHolidays: true, active: true,
    },
    {
      id: 'emp_02', employeeCode: 'EMP002', fullName: 'Diya Sharma',
      designation: 'Specialist', podId: 'pod_a', dailyCapacityMinutes: 480,
      weeklyOffCount: 1, preferredWeeklyOffDays: [0], skills: ['CS'],
      worksOnPublicHolidays: false, active: true,
    },
  ];
  const brands = [
    { id: 'brd_01', brandCode: 'BRD01', name: 'Kaveri Botanics', podId: 'pod_a', active: true },
    { id: 'brd_02', brandCode: 'BRD02', name: 'Mithi Chocolates', podId: 'pod_b', active: true },
  ];
  const processes = [
    { id: 'proc_cs', code: 'CS', name: 'Customer Support', active: true },
    { id: 'proc_acc', code: 'ACC', name: 'Abandoned Cart', active: true },
  ];
  const brandProcesses = [
    { id: 'bp_1', brandId: 'brd_01', processId: 'proc_cs', effortMinutes: 180, assignmentMode: 'flexible', active: true },
    { id: 'bp_2', brandId: 'brd_02', processId: 'proc_acc', effortMinutes: 360, assignmentMode: 'fixed', active: true },
  ];
  const allocations = [
    { id: 'a1', employeeId: 'emp_01', brandProcessId: 'bp_1', allocationType: 'primary', effectiveFrom: '2026-01-01', active: true },
    { id: 'a2', employeeId: 'emp_01', brandProcessId: 'bp_2', allocationType: 'backup', effectiveFrom: '2026-01-01', active: true },
  ];
  const absences = [
    { id: 'ab1', employeeId: 'emp_01', absenceType: 'leave', startDate: '2026-12-03', endDate: '2026-12-03', status: 'approved' },
  ];
  const days = [
    {
      id: 'd1', employeeId: 'emp_01', date: '2026-12-01', status: 'W',
      assignments: [
        { brandId: 'brd_01', processId: 'proc_cs', brandProcessId: 'bp_1', allocationType: 'primary', effortMinutes: 180, assignmentMode: 'flexible' },
        { brandId: 'brd_02', processId: 'proc_acc', brandProcessId: 'bp_2', allocationType: 'backup', effortMinutes: 360, assignmentMode: 'fixed', shiftStart: '09:00', shiftEnd: '15:00' },
      ],
      totalAssignedMinutes: 540, // Overloaded: 540 > 480!
      dailyCapacityMinutes: 480,
      remainingCapacityMinutes: -60,
      locked: false,
    },
    { id: 'd2', employeeId: 'emp_01', date: '2026-12-02', status: 'O', assignments: [], totalAssignedMinutes: 0, dailyCapacityMinutes: 480, remainingCapacityMinutes: 480 },
    { id: 'd3', employeeId: 'emp_01', date: '2026-12-03', status: 'L', assignments: [], totalAssignedMinutes: 0, dailyCapacityMinutes: 480, remainingCapacityMinutes: 480 },
    { id: 'd4', employeeId: 'emp_01', date: '2026-12-04', status: 'H', assignments: [], totalAssignedMinutes: 0, dailyCapacityMinutes: 480, remainingCapacityMinutes: 480 },
  ];
  const conflicts = [
    {
      id: 'cnf_cap', date: '2026-12-01', blocking: true, employeeIds: ['emp_01'],
      title: 'Daily workload capacity exceeded', description: '540m assigned > 480m capacity.',
    },
    {
      id: 'cnf_pref', date: '2026-12-02', blocking: false, employeeIds: ['emp_01'],
      title: 'Weekly off outside preferred weekday', description: 'Off on Wed instead of Sun.',
    },
  ];
  return { pods, employees, brands, processes, brandProcesses, allocations, absences, days, conflicts };
}

describe('employeeRosterUtils', () => {
  it('formats durations and builds Monday–Sunday leap-year calendars', () => {
    expect(formatDuration(330)).toBe('5h 30m');
    expect(formatDuration(480)).toBe('8h');
    expect(formatDuration(-60)).toBe('-1h');

    const feb2024 = buildMonthlyCalendarWeeks(2024, 2);
    expect(feb2024.flat().filter((c) => c.inCurrentMonth)).toHaveLength(29);
    const feb2025 = buildMonthlyCalendarWeeks(2025, 2);
    expect(feb2025.flat().filter((c) => c.inCurrentMonth)).toHaveLength(28);
  });

  it('computes breakdown, separates H from approved absences, detects overload, and distinguishes conflicts', () => {
    const f = makeFixtures();
    const data = computeEmployeeViewData({
      employeeId: 'emp_01',
      employees: f.employees,
      podsById: new Map(f.pods.map((x) => [x.id, x])),
      brandsById: new Map(f.brands.map((x) => [x.id, x])),
      processesById: new Map(f.processes.map((x) => [x.id, x])),
      brandProcessesById: new Map(f.brandProcesses.map((x) => [x.id, x])),
      allocations: f.allocations,
      absences: f.absences,
      dayMap: indexRosterDays(f.days),
      dayColumns: buildMonthDays(2026, 12).slice(0, 4),
      conflicts: f.conflicts,
    });

    expect(data.breakdown.W).toBe(1);
    expect(data.breakdown.O).toBe(1);
    expect(data.breakdown.L).toBe(1);
    expect(data.breakdown.H).toBe(1);
    expect(data.approvedAbsenceDays).toBe(1); // L only, NOT H!
    expect(data.monthlyWorkloadMinutes).toBe(540);
    expect(data.workloadSeries[0].isOverloaded).toBe(true);
    expect(data.workloadSeries[0].overloadMinutes).toBe(60);
    expect(data.blockingConflicts).toHaveLength(1);
    expect(data.warningConflicts).toHaveLength(1);
    expect(data.effectiveAllocations.find((a) => a.brandProcessId === 'bp_2').isCrossPod).toBe(true);
  });
});

describe('EmployeeRosterView', () => {
  it('renders calendar, selected-day overload, allocations, preferences, cross-view links, and switches employee', () => {
    const f = makeFixtures();
    const onSelectEmployee = vi.fn();
    const onNavigateBrand = vi.fn();

    render(
      <MemoryRouter>
        <EmployeeRosterView
          year={2026}
          month={12}
          activeRoster={{ id: 'r1', revision: 1, lifecycleStatus: 'draft' }}
          selectedEmployeeId="emp_01"
          onSelectEmployee={onSelectEmployee}
          resources={f}
          dayColumns={buildMonthDays(2026, 12).slice(0, 4)}
          dayMap={indexRosterDays(f.days)}
          conflicts={f.conflicts}
          conflictMap={indexCellConflicts(f.conflicts)}
          podsById={new Map(f.pods.map((x) => [x.id, x]))}
          brandsById={new Map(f.brands.map((x) => [x.id, x]))}
          processesById={new Map(f.processes.map((x) => [x.id, x]))}
          brandProcessesById={new Map(f.brandProcesses.map((x) => [x.id, x]))}
          isReadOnly={false}
          canPublish={false}
          publishDisabledReason="Overload conflict"
          validating={false}
          publishing={false}
          onValidate={vi.fn()}
          onPublish={vi.fn()}
          onOpenGenerate={vi.fn()}
          onOpenRevisions={vi.fn()}
          onOpenArchive={vi.fn()}
          onEditCell={vi.fn()}
          onNavigateBrand={onNavigateBrand}
          onNavigateProcess={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Monthly employee schedule — Dec 2026')).toBeInTheDocument();
    expect(screen.getByText('Brand & process allocations (2)')).toBeInTheDocument();
    expect(screen.getByText('Availability & scheduling preferences')).toBeInTheDocument();
    expect(screen.getByText(/Sunday/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Publish roster/i })).toBeDisabled();

    // Navigate to Brand View from allocations table
    fireEvent.click(screen.getAllByRole('button', { name: /BRD01 – Kaveri Botanics/i })[0]);
    expect(onNavigateBrand).toHaveBeenCalledWith('brd_01');

    // Switch employee
    fireEvent.change(screen.getByLabelText('Employee'), { target: { value: 'emp_02' } });
    expect(onSelectEmployee).toHaveBeenCalledWith('emp_02');
  });
});
