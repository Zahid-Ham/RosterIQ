import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import {
  computePodViewData,
  getEmployeePrimaryBrands,
} from '../utils/coverageUtils.js';
import { buildMonthDays, indexCellConflicts, indexRosterDays } from '../utils/rosterUtils.js';
import { PodRosterView } from '../components/roster/views/PodRosterView.jsx';

function makeFixtures() {
  const pods = [
    { id: 'pod_a', name: 'Pod A', leadEmployeeId: 'emp_01', active: true },
    { id: 'pod_b', name: 'Pod B', leadEmployeeId: 'emp_02', active: true },
  ];
  const employees = [
    { id: 'emp_01', employeeCode: 'EMP001', fullName: 'Aarav Mehta', designation: 'Pod Lead', podId: 'pod_a', active: true },
    { id: 'emp_02', employeeCode: 'EMP002', fullName: 'Meera Krishnan', designation: 'Pod Lead', podId: 'pod_b', active: true },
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
    { id: 'bp_01', brandId: 'brd_01', processId: 'proc_cs', effortMinutes: 180, active: true },
    { id: 'bp_02', brandId: 'brd_01', processId: 'proc_acc', effortMinutes: 90, active: true },
    { id: 'bp_03', brandId: 'brd_02', processId: 'proc_cs', effortMinutes: 180, active: true },
  ];
  const allocations = [
    { id: 'a1', employeeId: 'emp_01', brandProcessId: 'bp_01', allocationType: 'primary', effectiveFrom: '2026-01-01', active: true },
    // Backup allocation to brd_02 MUST NOT appear in primary brands column
    { id: 'a2', employeeId: 'emp_01', brandProcessId: 'bp_03', allocationType: 'backup', effectiveFrom: '2026-01-01', active: true },
    { id: 'a3', employeeId: 'emp_02', brandProcessId: 'bp_03', allocationType: 'primary', effectiveFrom: '2026-01-01', active: true },
  ];
  const days = [
    { id: 'd1', employeeId: 'emp_01', date: '2026-12-01', status: 'W', assignments: [], totalAssignedMinutes: 0, dailyCapacityMinutes: 480 },
    { id: 'd2', employeeId: 'emp_01', date: '2026-12-02', status: 'L', assignments: [], totalAssignedMinutes: 0, dailyCapacityMinutes: 480 },
    { id: 'd3', employeeId: 'emp_02', date: '2026-12-01', status: 'W', assignments: [], totalAssignedMinutes: 0, dailyCapacityMinutes: 480 },
  ];
  const coverage = [
    // bp_01 covered on Dec 01 by emp_01, and on Dec 02 by CROSS-POD backup emp_02!
    { id: 'c1', brandProcessId: 'bp_01', date: '2026-12-01', operating: true, requiredStaff: 1, actualStaff: 1, assignedEmployeeIds: ['emp_01'] },
    { id: 'c2', brandProcessId: 'bp_01', date: '2026-12-02', operating: true, requiredStaff: 2, actualStaff: 1, assignedEmployeeIds: ['emp_02'] },
    // bp_02 closed both days -> zero demand (N/A)
    { id: 'c3', brandProcessId: 'bp_02', date: '2026-12-01', operating: false, requiredStaff: 0, actualStaff: 0, assignedEmployeeIds: [] },
  ];
  const conflicts = [
    {
      id: 'cnf_1',
      date: '2026-12-02',
      conflictType: 'INSUFFICIENT_STAFFING',
      severity: 'critical',
      blocking: true,
      employeeIds: ['emp_01'],
      brandIds: ['brd_01'],
      brandProcessIds: ['bp_01'],
      title: 'Insufficient staffing: Kaveri Botanics CS',
      description: 'Needs 2, only 1 assigned.',
    },
  ];
  return { pods, employees, brands, processes, brandProcesses, allocations, days, coverage, conflicts };
}

describe('coverageUtils', () => {
  it('excludes backup allocations from employee primary brands', () => {
    const f = makeFixtures();
    const bpMap = new Map(f.brandProcesses.map((x) => [x.id, x]));
    const bMap = new Map(f.brands.map((x) => [x.id, x]));
    const prim = getEmployeePrimaryBrands('emp_01', f.allocations, bpMap, bMap);
    expect(prim.map((b) => b.brandCode)).toEqual(['BRD01']);
  });

  it('computes distinct brands, pod coverage, cross-pod support, zero-demand N/A, and deduplicated conflicts', () => {
    const f = makeFixtures();
    const data = computePodViewData({
      podId: 'pod_a',
      employees: f.employees,
      brands: f.brands,
      processesById: new Map(f.processes.map((x) => [x.id, x])),
      brandProcesses: f.brandProcesses,
      coverage: f.coverage,
      conflicts: f.conflicts,
      dayMap: indexRosterDays(f.days),
      dayColumns: buildMonthDays(2026, 12).slice(0, 2),
      availabilityDate: '2026-12-01',
    });

    // Only 1 distinct brand owned by pod_a (even though it has 2 processes)
    expect(data.podBrands).toHaveLength(1);
    expect(data.totalRequired).toBe(3);
    expect(data.totalFulfilled).toBe(2);
    expect(data.coveragePct).toBeCloseTo(66.7, 1);
    expect(data.dailyAvailability.available).toBe(1);
    expect(data.dailyAvailability.total).toBe(1);
    expect(data.blockingConflicts).toHaveLength(1);

    const bp1 = data.bpRows.find((r) => r.bpId === 'bp_01');
    expect(bp1.externalSupportDays).toBe(1);
    const bp2 = data.bpRows.find((r) => r.bpId === 'bp_02');
    expect(bp2.coveragePct).toBeNull(); // Zero demand -> N/A
  });
});

describe('PodRosterView', () => {
  it('renders pod identity, primary brand badges, opens heatmap detail with cross-pod backup, and switches pods', async () => {
    const f = makeFixtures();
    const onSelectPod = vi.fn();

    render(
      <PodRosterView
        year={2026}
        month={12}
        activeRoster={{ id: 'r1', revision: 1, lifecycleStatus: 'draft' }}
        pods={f.pods}
        selectedPodId="pod_a"
        onSelectPod={onSelectPod}
        resources={f}
        dayColumns={buildMonthDays(2026, 12).slice(0, 2)}
        dayMap={indexRosterDays(f.days)}
        coverage={f.coverage}
        conflicts={f.conflicts}
        conflictMap={indexCellConflicts(f.conflicts)}
        holidayDates={new Set()}
        podsById={new Map(f.pods.map((x) => [x.id, x]))}
        brandsById={new Map(f.brands.map((x) => [x.id, x]))}
        processesById={new Map(f.processes.map((x) => [x.id, x]))}
        brandProcessesById={new Map(f.brandProcesses.map((x) => [x.id, x]))}
        employeesById={new Map(f.employees.map((x) => [x.id, x]))}
        isReadOnly={false}
        canPublish={false}
        publishDisabledReason="Other pod has blocking conflicts"
        validating={false}
        publishing={false}
        onValidate={vi.fn()}
        onPublish={vi.fn()}
        onOpenGenerate={vi.fn()}
        onOpenRevisions={vi.fn()}
        onOpenArchive={vi.fn()}
        onSelectCell={vi.fn()}
        onBatchLock={vi.fn()}
      />
    );

    expect(screen.getAllByText('Pod A').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Pod Lead:/i)).toBeInTheDocument();
    expect(screen.getAllByText('66.7%').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: /Publish roster/i })).toBeDisabled();

    // Open heatmap detail dialog on 2026-12-02 (partial + cross-pod backup Meera Krishnan)
    const hmBtn = screen.getByRole('button', {
      name: /BRD01, Customer Support, 2026-12-02/i,
    });
    fireEvent.click(hmBtn);
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Cross-pod backup')).toBeInTheDocument();
      expect(screen.getByText('Meera Krishnan')).toBeInTheDocument();
    });

    // Switch pod
    fireEvent.change(screen.getByLabelText('Pod'), { target: { value: 'pod_b' } });
    expect(onSelectPod).toHaveBeenCalledWith('pod_b');
  });
});
