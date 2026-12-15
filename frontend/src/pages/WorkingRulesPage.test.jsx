import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { WorkingRulesPage } from './WorkingRulesPage.jsx';
import {
  computeCalendarDirectoryMetrics,
  evaluateHolidayOutcome,
  getCalendarUsage,
  summarizeOperatingWeekdays,
} from '../utils/workingRulesUtils.js';

describe('workingRulesUtils', () => {
  it('evaluates precedence: date override > holiday policy > weekday rule', () => {
    const cal = {
      workingWeekdays: [0, 1, 2, 3, 4, 5],
      operatesOnPublicHolidays: false,
      dateOverrides: { '2026-12-25': true },
    };
    expect(summarizeOperatingWeekdays(cal.workingWeekdays)).toBe('Mon – Sat');
    expect(evaluateHolidayOutcome(cal, '2026-12-25')).toEqual({ open: true, rule: 'Date override' });
    expect(evaluateHolidayOutcome(cal, '2026-12-24')).toEqual({ open: false, rule: 'Holiday policy' });
  });

  it('computes calendar metrics and distinct usage accurately', () => {
    const calendars = [
      { id: 'c1', active: true, dateOverrides: { '2026-12-25': true } },
      { id: 'c2', active: true, dateOverrides: {} },
    ];
    const brands = [{ id: 'b1', defaultCalendarId: 'c1', active: true }];
    const brandProcesses = [
      { id: 'bp1', brandId: 'b1', processId: 'cs', active: true, dateStaffOverrides: { '2026-12-18': 3 } },
      { id: 'bp2', brandId: 'b1', processId: 'ndr', calendarOverrideId: 'c2', active: true },
    ];
    const holidays = [
      { id: 'h1', date: '2026-12-25' },
      { id: 'h2', date: '2026-12-25' }, // duplicate date
    ];
    const m = computeCalendarDirectoryMetrics({ calendars, brands, brandProcesses, holidays, year: 2026 });
    expect(m.totalCalendars).toBe(2);
    expect(m.calendarRulesCount).toBe(2);
    expect(m.holidayDatesCount).toBe(1);
    expect(m.dateSpecificOverridesCount).toBe(2);
    expect(m.brandsWithCalendarPct).toBe(100);

    const u = getCalendarUsage('c1', { brands, brandProcesses });
    expect(u.distinctBrands).toBe(1);
    expect(u.distinctProcesses).toBe(1);
    expect(u.rows[0].assignmentSource).toBe('Inherited default');
  });
});

describe('WorkingRulesPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders master-detail calendar workspace, weekly rules, and switches tabs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        let body = { items: [], total: 0 };
        if (u.includes('/calendars')) {
          body = {
            items: [
              { id: 'cal_std', name: 'Standard Operations', calendarType: 'sundays_and_holidays_off', workingWeekdays: [0, 1, 2, 3, 4, 5], operatesOnPublicHolidays: false, active: true },
            ],
          };
        } else if (u.includes('/holidays')) {
          body = { items: [{ id: 'h1', date: '2026-12-25', name: 'Christmas Day' }] };
        } else if (u.includes('/brands')) {
          body = { items: [{ id: 'b1', name: 'UrbanCart', podId: 'pod_a', defaultCalendarId: 'cal_std', active: true }] };
        } else if (u.includes('/processes')) {
          body = { items: [{ id: 'cs', name: 'Customer Support', code: 'CS' }] };
        } else if (u.includes('/brand-processes')) {
          body = { items: [{ id: 'bp1', brandId: 'b1', processId: 'cs', minimumStaff: 2, effortMinutes: 180, active: true }] };
        } else if (u.includes('/pods')) {
          body = { items: [{ id: 'pod_a', name: 'Pod A' }] };
        }
        return { ok: true, headers: { get: () => 'application/json' }, json: async () => body };
      })
    );

    render(
      <MemoryRouter initialEntries={['/app/rules']}>
        <Routes>
          <Route path="/app/rules" element={<WorkingRulesPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Working Rules & Calendars Management' })).toBeInTheDocument();
      expect(screen.getByText('Standard Operations (cal_std)')).toBeInTheDocument();
      expect(screen.getByText('Weekly operating rules')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Usage/i }));
    await waitFor(() => {
      expect(screen.getByText('Inherited default')).toBeInTheDocument();
    });
  });
});
