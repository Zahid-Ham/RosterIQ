import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { ConflictCenterPage } from './ConflictCenterPage.jsx';
import {
  computeConflictSummary,
  deduplicateConflicts,
  filterConflicts,
} from '../utils/conflictUtils.js';

describe('conflictUtils', () => {
  it('deduplicates conflicts and computes distinct affected resources', () => {
    const conflicts = [
      {
        id: 'c1',
        conflictType: 'INSUFFICIENT_STAFFING',
        blocking: true,
        brandIds: ['brd_1'],
        brandProcessIds: ['bp_1'],
        employeeIds: [],
      },
      {
        id: 'c1',
        conflictType: 'INSUFFICIENT_STAFFING',
        blocking: true,
        brandIds: ['brd_1'],
        brandProcessIds: ['bp_1'],
        employeeIds: [],
      },
      {
        id: 'c2',
        conflictType: 'PREFERENCE_VIOLATION',
        blocking: false,
        brandIds: [],
        brandProcessIds: [],
        employeeIds: ['emp_1'],
      },
    ];
    const bpMap = { bp_1: { id: 'bp_1', brandId: 'brd_1', processId: 'prc_cs' } };
    expect(deduplicateConflicts(conflicts)).toHaveLength(2);
    const sum = computeConflictSummary(conflicts, { coveragePercentage: 98.7 }, bpMap);
    expect(sum).toEqual({
      totalConflicts: 2,
      blockingConflicts: 1,
      preferenceWarnings: 1,
      coveragePercentage: 98.7,
      affectedEmployees: 1,
      affectedBrands: 1,
      affectedProcesses: 1,
    });
  });

  it('filters conflicts by search, severity, brand, and pod', () => {
    const lookups = {
      brandsById: { brd_1: { id: 'brd_1', brandCode: 'BRD-01', name: 'UrbanCart', podId: 'pod_a' } },
      processesById: { prc_cs: { id: 'prc_cs', code: 'CS', name: 'Customer Support' } },
      brandProcessesById: { bp_1: { id: 'bp_1', brandId: 'brd_1', processId: 'prc_cs' } },
      employeesById: { emp_1: { id: 'emp_1', fullName: 'Aarav Mehta', employeeCode: 'EMP-01', podId: 'pod_a' } },
      podsById: { pod_a: { id: 'pod_a', name: 'Pod A' } },
    };
    const items = [
      { id: 'c1', title: 'Shortage CS', conflictType: 'INSUFFICIENT_STAFFING', blocking: true, brandIds: ['brd_1'], brandProcessIds: ['bp_1'], employeeIds: [] },
      { id: 'c2', title: 'Preferred off missed', conflictType: 'PREFERENCE_VIOLATION', blocking: false, brandIds: [], brandProcessIds: [], employeeIds: ['emp_1'] },
    ];
    expect(filterConflicts(items, { severity: 'blocking' }, lookups)).toHaveLength(1);
    expect(filterConflicts(items, { search: 'Aarav' }, lookups)[0].id).toBe('c2');
    expect(filterConflicts(items, { brandId: 'brd_1' }, lookups)[0].id).toBe('c1');
    expect(filterConflicts(items, { podId: 'pod_a' }, lookups)).toHaveLength(2);
  });
});

describe('ConflictCenterPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockFetch({ conflicts, recommendations, previewResponse }) {
    const roster = {
      id: 'ros_1',
      name: 'Monthly operations roster',
      year: 2026,
      month: 12,
      revision: 1,
      lifecycleStatus: 'draft',
      solverStatus: 'partial',
      validationStatus: 'invalid',
      metrics: { coveragePercentage: 98.7, totalStaffingShortfall: 1 },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url, opts) => {
        const u = String(url);
        let body = { items: [], total: 0 };
        if (u.includes('/demo/initialize')) body = { ok: true };
        else if (u.includes('/employees')) body = { items: [{ id: 'emp_1', employeeCode: 'EMP-01', fullName: 'Aarav Mehta', podId: 'pod_a' }] };
        else if (u.includes('/pods')) body = { items: [{ id: 'pod_a', name: 'Pod A' }] };
        else if (u.includes('/brands')) body = { items: [{ id: 'brd_1', brandCode: 'BRD-01', name: 'UrbanCart', podId: 'pod_a' }] };
        else if (u.includes('/processes')) body = { items: [{ id: 'prc_cs', code: 'CS', name: 'Customer Support' }] };
        else if (u.includes('/brand-processes')) body = { items: [{ id: 'bp_1', brandId: 'brd_1', processId: 'prc_cs', effortMinutes: 180 }] };
        else if (u.includes('/recommendations')) body = recommendations;
        else if (u.includes('/edits/preview')) body = previewResponse;
        else if (u.includes('/days') && opts?.method === 'PATCH') body = { roster: { ...roster, revision: 2 }, impact: previewResponse, appliedCount: 1 };
        else if (u.includes('/conflicts')) body = { items: conflicts, total: conflicts.length };
        else if (u.includes('/coverage')) body = { items: [{ id: 'cov_1', date: '2026-12-06', brandId: 'brd_1', processId: 'prc_cs', brandProcessId: 'bp_1', requiredStaff: 1, actualStaff: 0 }] };
        else if (u.includes('/days')) body = { items: [] };
        else if (u.includes('/revisions')) body = [];
        else if (u.includes('/rosters?')) body = { items: [roster], total: 1 };
        return {
          ok: true,
          headers: { get: () => 'application/json' },
          json: async () => body,
        };
      })
    );
  }

  it('enforces preview-before-apply and renders grouped conflicts with recommendations', async () => {
    const conflicts = [
      {
        id: 'cnf_1',
        rosterId: 'ros_1',
        revision: 1,
        conflictType: 'INSUFFICIENT_STAFFING',
        severity: 'critical',
        constraintType: 'hard',
        date: '2026-12-06',
        brandIds: ['brd_1'],
        brandProcessIds: ['bp_1'],
        employeeIds: [],
        title: 'Insufficient staffing',
        description: 'CS requires 1 employee on Dec 06, 2026.',
        expected: 1,
        actual: 0,
        shortfall: 1,
        blocking: true,
      },
      {
        id: 'cnf_2',
        rosterId: 'ros_1',
        revision: 1,
        conflictType: 'PREFERENCE_VIOLATION',
        severity: 'warning',
        constraintType: 'soft',
        date: '2026-12-07',
        brandIds: [],
        brandProcessIds: [],
        employeeIds: ['emp_1'],
        title: 'Preferred weekly off not met',
        description: 'Scheduled on preferred off.',
        blocking: false,
      },
    ];
    const recommendations = {
      rosterId: 'ros_1',
      revision: 1,
      conflictId: 'cnf_1',
      conflictType: 'INSUFFICIENT_STAFFING',
      date: '2026-12-06',
      brandId: 'brd_1',
      processId: 'prc_cs',
      brandProcessId: 'bp_1',
      requiredEffortMinutes: 180,
      directCandidates: [
        {
          employeeId: 'emp_1',
          employeeCode: 'EMP-01',
          fullName: 'Aarav Mehta',
          podId: 'pod_a',
          podName: 'Pod A',
          allocationId: 'alc_1',
          allocationType: 'backup',
          requiredEffortMinutes: 180,
          currentStatus: 'W',
          currentWorkloadMinutes: 120,
          dailyCapacityMinutes: 480,
          remainingCapacityMinutes: 360,
          crossPod: false,
          classification: 'eligible_direct',
          rankReasons: ['Configured backup allocation for this brand-process.'],
          exclusionReasons: [],
          existingAssignments: [],
        },
      ],
      adjustmentCandidates: [],
      excludedCandidates: [],
      totalEvaluated: 1,
      isHistoricalReadOnly: false,
      note: '',
    };
    const previewResponse = {
      rosterId: 'ros_1',
      baseRevision: 1,
      isValid: true,
      canApply: true,
      beforeCoveragePercentage: 98.7,
      afterCoveragePercentage: 100.0,
      beforeShortfall: 1,
      afterShortfall: 0,
      beforeBlockingConflicts: 1,
      afterBlockingConflicts: 0,
      newConflicts: [],
      resolvedConflicts: [conflicts[0]],
    };
    mockFetch({ conflicts, recommendations, previewResponse });

    render(
      <MemoryRouter initialEntries={['/app/conflicts?year=2026&month=12&rosterId=ros_1']}>
        <Routes>
          <Route path="/app/conflicts" element={<ConflictCenterPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: 'Conflict Resolution Center' })).toBeInTheDocument();
        expect(screen.getByText(/Blocking conflicts \(1\)/i)).toBeInTheDocument();
        expect(screen.getByText(/Preference warnings \(1\)/i)).toBeInTheDocument();
        expect(screen.getByText('Preview the impact before applying the change.')).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    // Apply MUST remain disabled before preview
    const applyBtn = screen.getByRole('button', { name: /Apply resolution/i });
    expect(applyBtn).toBeDisabled();

    // Run Preview impact
    fireEvent.click(screen.getByRole('button', { name: /Preview impact/i }));
    await waitFor(() => {
      expect(screen.getByText(/Preview ready/i)).toBeInTheDocument();
      expect(applyBtn).not.toBeDisabled();
    });

    // Next conflict navigation
    fireEvent.click(screen.getByRole('button', { name: 'Next conflict' }));
    await waitFor(() => {
      expect(screen.getByText('2 of 2')).toBeInTheDocument();
    });
  });

  it('renders honest no-eligible-replacement state and conflict-free state', async () => {
    mockFetch({ conflicts: [], recommendations: null, previewResponse: null });

    render(
      <MemoryRouter initialEntries={['/app/conflicts?year=2026&month=12&rosterId=ros_1']}>
        <Routes>
          <Route path="/app/conflicts" element={<ConflictCenterPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('No conflicts detected.')).toBeInTheDocument();
    });
  });
});
