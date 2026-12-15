import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { BrandsProcessesPage } from './BrandsProcessesPage.jsx';
import {
  computeBrandDirectoryMetrics,
  getDistinctBrandResourceCounts,
  summarizeBrandOperatingRules,
} from '../utils/brandManagementUtils.js';

describe('brandManagementUtils', () => {
  it('computes distinct global processes vs brand-process configurations', () => {
    const m = computeBrandDirectoryMetrics({
      brands: [
        { id: 'b1', active: true },
        { id: 'b2', active: true },
        { id: 'b3', active: false },
      ],
      processes: [{ id: 'p1', active: true }, { id: 'p2', active: true }],
      brandProcesses: [
        { id: 'bp1', brandId: 'b1', processId: 'p1', active: true },
        { id: 'bp2', brandId: 'b1', processId: 'p2', active: true },
      ],
      calendars: [{ id: 'c1' }, { id: 'c2' }],
    });
    expect(m).toEqual({
      totalBrands: 2,
      totalProcesses: 2,
      totalBrandProcesses: 2,
      totalCalendars: 2,
      brandsWithProcessesPct: 50,
    });
  });

  it('summarizes mixed operating calendars, modes, and distinct primary resources', () => {
    const summary = summarizeBrandOperatingRules(
      { defaultCalendarId: 'c1' },
      [
        { active: true, calendarOverrideId: 'c1', minimumStaff: 2, effortMinutes: 180, assignmentMode: 'fixed' },
        { active: true, calendarOverrideId: 'c2', minimumStaff: 1, effortMinutes: 120, assignmentMode: 'flexible' },
      ],
      { c1: { name: 'All Days' }, c2: { name: 'No Holidays' } }
    );
    expect(summary.calendarLabel).toBe('Varies by process');
    expect(summary.modeLabel).toBe('Mixed (Fixed / Flexible)');
    expect(summary.staffingLabel).toBe('1–2 units (process-specific)');

    const resCounts = getDistinctBrandResourceCounts([
      { employeeId: 'e1', allocationType: 'primary', active: true },
      { employeeId: 'e1', allocationType: 'primary', active: true },
      { employeeId: 'e2', allocationType: 'backup', active: true },
    ]);
    expect(resCounts).toEqual({ primaryCount: 1, backupCount: 1 });
  });
});

describe('BrandsProcessesPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders master-detail brand directory, overview panels, and switches tabs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        let body = { items: [], total: 0 };
        if (u.includes('/pods')) body = { items: [{ id: 'pod_a', name: 'Pod A' }] };
        else if (u.includes('/calendars')) body = { items: [{ id: 'cal_1', name: 'Standard Operations', workingWeekdays: [0, 1, 2, 3, 4, 5, 6], operatesOnPublicHolidays: true }] };
        else if (u.includes('/processes')) body = { items: [{ id: 'prc_cs', code: 'CS', name: 'Customer Support', active: true }] };
        else if (u.includes('/brand-processes')) body = { items: [{ id: 'bp_1', brandId: 'brd_1', processId: 'prc_cs', minimumStaff: 2, effortMinutes: 180, assignmentMode: 'flexible', active: true }] };
        else if (u.includes('/brands')) body = { items: [{ id: 'brd_1', brandCode: 'BRD-01', name: 'UrbanCart', podId: 'pod_a', defaultCalendarId: 'cal_1', active: true }] };
        else if (u.includes('/allocations')) body = { items: [{ id: 'alc_1', employeeId: 'emp_1', brandProcessId: 'bp_1', allocationType: 'primary', effectiveFrom: '2026-12-01', active: true }] };
        else if (u.includes('/employees')) body = { items: [{ id: 'emp_1', fullName: 'Aarav Mehta', employeeCode: 'EMP-01' }] };
        return { ok: true, headers: { get: () => 'application/json' }, json: async () => body };
      })
    );

    render(
      <MemoryRouter initialEntries={['/app/brands']}>
        <Routes>
          <Route path="/app/brands" element={<BrandsProcessesPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Brands & Processes Management' })).toBeInTheDocument();
      expect(screen.getByText('UrbanCart (BRD-01)')).toBeInTheDocument();
      expect(screen.getByText('Operating rule (summary)')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Allocations/i }));
    await waitFor(() => {
      expect(screen.getByText(/Distinct primary:/i)).toBeInTheDocument();
      expect(screen.getByText(/Aarav Mehta \(EMP-01\)/i)).toBeInTheDocument();
    });
  });
});
