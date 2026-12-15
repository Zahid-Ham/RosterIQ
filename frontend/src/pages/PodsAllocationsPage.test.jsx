import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { PodsPage } from './PodsPage.jsx';
import {
  computePodDirectoryMetrics,
  computePodWorkspaceData,
} from '../utils/podManagementUtils.js';

describe('podManagementUtils', () => {
  it('computes distinct allocated employees and cross-pod inbound/outbound/union accurately', () => {
    const pods = [
      { id: 'pod_a', name: 'Pod A', active: true },
      { id: 'pod_b', name: 'Pod B', active: true },
    ];
    const employees = [
      { id: 'e1', podId: 'pod_a', active: true },
      { id: 'e2', podId: 'pod_b', active: true },
    ];
    const brands = [
      { id: 'b1', podId: 'pod_a', active: true },
      { id: 'b2', podId: 'pod_b', active: true },
    ];
    const brandProcesses = [
      { id: 'bp1', brandId: 'b1', processId: 'cs', active: true },
      { id: 'bp2', brandId: 'b2', processId: 'ndr', active: true },
    ];
    const allocations = [
      { id: 'a1', employeeId: 'e1', brandProcessId: 'bp1', allocationType: 'primary', effectiveFrom: '2026-12-01', active: true },
      { id: 'a2', employeeId: 'e1', brandProcessId: 'bp2', allocationType: 'backup', effectiveFrom: '2026-12-01', active: true }, // outbound from A, inbound to B
      { id: 'a3', employeeId: 'e2', brandProcessId: 'bp1', allocationType: 'backup', effectiveFrom: '2026-12-01', active: true }, // inbound to A
    ];

    const m = computePodDirectoryMetrics({ pods, employees, brands, brandProcesses, allocations });
    expect(m).toEqual({
      totalPods: 2,
      allocatedEmployees: 2,
      primaryAllocations: 1,
      backupAllocations: 2,
      crossPodAllocations: 2,
    });

    const wsA = computePodWorkspaceData(pods[0], { employees, brands, brandProcesses, allocations });
    expect(wsA.internal).toHaveLength(1);
    expect(wsA.outbound).toHaveLength(1);
    expect(wsA.inbound).toHaveLength(1);
    expect(wsA.allRelated).toHaveLength(3);
    expect(wsA.missingPrimaryCount).toBe(0);
    expect(wsA.distinctProcessCount).toBe(2);
  });
});

describe('PodsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders master-detail pod workspace and switches to Cross-Pod Support tab', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        let body = { items: [], total: 0 };
        if (u.includes('/pods')) body = { items: [{ id: 'pod_a', name: 'Pod A', leadEmployeeId: 'e1', active: true }] };
        else if (u.includes('/employees')) body = { items: [{ id: 'e1', fullName: 'Aarav Mehta', employeeCode: 'EMP-01', podId: 'pod_a', active: true, dailyCapacityMinutes: 480 }] };
        else if (u.includes('/brands')) body = { items: [{ id: 'b1', name: 'UrbanCart', brandCode: 'BRD-01', podId: 'pod_a', active: true }] };
        else if (u.includes('/processes')) body = { items: [{ id: 'cs', name: 'Customer Support', code: 'CS', active: true }] };
        else if (u.includes('/brand-processes')) body = { items: [{ id: 'bp1', brandId: 'b1', processId: 'cs', effortMinutes: 180, assignmentMode: 'flexible', active: true }] };
        else if (u.includes('/allocations')) body = { items: [{ id: 'a1', employeeId: 'e1', brandProcessId: 'bp1', allocationType: 'primary', effectiveFrom: '2026-12-01', active: true }] };
        return { ok: true, headers: { get: () => 'application/json' }, json: async () => body };
      })
    );

    render(
      <MemoryRouter initialEntries={['/app/pods']}>
        <Routes>
          <Route path="/app/pods" element={<PodsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Pods & Resource Allocations Management' })).toBeInTheDocument();
      expect(screen.getByText('Pod A (pod_a)')).toBeInTheDocument();
      expect(screen.getByText(/All active brand-process configurations have at least one effective primary allocation/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Cross-Pod Support/i }));
    await waitFor(() => {
      expect(screen.getByText(/Inbound support/i)).toBeInTheDocument();
      expect(screen.getByText(/Outbound support/i)).toBeInTheDocument();
    });
  });
});
