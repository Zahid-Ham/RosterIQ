import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { AvailabilityPage } from './AvailabilityPage.jsx';
import {
  computeEmployeeAvailabilitySummary,
  getDistinctDaysInMonthByType,
  getInclusiveDaysBetween,
  shiftMonth,
} from '../utils/availabilityManagementUtils.js';

describe('availabilityManagementUtils', () => {
  it('handles cross-month absence intersection and December-to-January transitions', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 });
    expect(getInclusiveDaysBetween('2026-12-29', '2027-01-03')).toBe(6);

    const absences = [
      { employeeId: 'e1', absenceType: 'leave', status: 'approved', startDate: '2026-12-29', endDate: '2027-01-03' },
    ];
    expect(getDistinctDaysInMonthByType(absences, 'e1', 'leave', 2026, 12).size).toBe(3);
    expect(getDistinctDaysInMonthByType(absences, 'e1', 'leave', 2027, 1).size).toBe(3);
  });

  it('uses union of overlapping leave and entitled holiday without double-counting', () => {
    const summary = computeEmployeeAvailabilitySummary({
      employee: { id: 'e1', worksOnPublicHolidays: false, holidayCalendarId: 'cal_1' },
      absences: [
        { employeeId: 'e1', absenceType: 'leave', status: 'approved', startDate: '2026-12-25', endDate: '2026-12-26' },
      ],
      holidays: [{ id: 'h1', date: '2026-12-25', name: 'Christmas', calendarId: 'cal_1' }],
      rosterDays: [],
      year: 2026,
      month: 12,
    });
    expect(summary.leaveDays).toBe(2);
    expect(summary.publicHolidayCount).toBe(1);
    expect(summary.totalMandatoryUnavailableDays).toBe(2);
    expect(summary.workingDays).toBe(29);
  });
});

describe('AvailabilityPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders master-detail availability workspace, calendar, and switches tabs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        let body = { items: [], total: 0 };
        if (u.includes('/pods')) body = { items: [{ id: 'pod_a', name: 'Pod A', leadEmployeeId: 'e1' }] };
        else if (u.includes('/employees')) body = { items: [{ id: 'e1', fullName: 'Aarav Mehta', employeeCode: 'EMP-01', podId: 'pod_a', designation: 'Agent', active: true }] };
        else if (u.includes('/absences')) body = { items: [{ id: 'ab1', employeeId: 'e1', absenceType: 'leave', startDate: '2026-12-10', endDate: '2026-12-11', status: 'approved', reason: 'Planned leave' }] };
        else if (u.includes('/holidays')) body = { items: [{ id: 'h1', date: '2026-12-25', name: 'Christmas Day', calendarId: 'cal_1' }] };
        return { ok: true, headers: { get: () => 'application/json' }, json: async () => body };
      })
    );

    render(
      <MemoryRouter initialEntries={['/app/availability?year=2026&month=12']}>
        <Routes>
          <Route path="/app/availability" element={<AvailabilityPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Leave & Availability Management' })).toBeInTheDocument();
      expect(screen.getByText('Aarav Mehta (EMP-01)')).toBeInTheDocument();
      expect(screen.getByText('December 2026')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '2026-12-10, Approved leave' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Unavailability/i }));
    await waitFor(() => {
      expect(screen.getByText(/Mandatory unavailability records/i)).toBeInTheDocument();
    });
  });
});
