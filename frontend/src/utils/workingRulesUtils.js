/**
 * Pure utilities for Working Rules & Calendars Management metrics, usage aggregation,
 * weekday summaries, and effective rule inspection.
 */

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function summarizeOperatingWeekdays(workingWeekdays = []) {
  const days = Array.from(new Set(workingWeekdays)).sort((a, b) => a - b);
  if (days.length === 0) return 'None';
  if (days.length === 7) return 'Mon – Sun';
  if (days.length === 6 && !days.includes(6)) return 'Mon – Sat';
  if (days.length === 5 && days[0] === 0 && days[4] === 4) return 'Mon – Fri';
  return days.map((d) => DAY_SHORT[d] || d).join(', ');
}

export function computeCalendarDirectoryMetrics({
  calendars = [],
  brands = [],
  brandProcesses = [],
  holidays = [],
  year = 2026,
}) {
  const nonArchivedCals = calendars.filter((c) => c.active !== false);
  const calIds = new Set(calendars.map((c) => c.id));
  const brandsById = Object.fromEntries(brands.map((b) => [b.id, b]));
  const activeBrands = brands.filter((b) => b.active !== false);
  const activeBps = brandProcesses.filter((bp) => bp.active !== false);

  let validCalendarRules = 0;
  let bpDateOverrides = 0;
  const brandHasMissingRule = new Set();

  for (const bp of activeBps) {
    const brand = brandsById[bp.brandId];
    const resolvedCalId = bp.calendarOverrideId || brand?.defaultCalendarId;
    if (resolvedCalId && calIds.has(resolvedCalId)) {
      validCalendarRules += 1;
    } else if (bp.brandId) {
      brandHasMissingRule.add(bp.brandId);
    }
    bpDateOverrides += Object.keys(bp.dateStaffOverrides || {}).length;
  }

  let calDateOverrides = 0;
  for (const c of nonArchivedCals) {
    calDateOverrides += Object.keys(c.dateOverrides || {}).length;
  }

  const holidayDates = new Set();
  for (const h of holidays) {
    if (h.date && h.date.startsWith(`${year}-`)) holidayDates.add(h.date);
  }

  const completeBrands = activeBrands.filter(
    (b) => (b.defaultCalendarId && calIds.has(b.defaultCalendarId)) || !brandHasMissingRule.has(b.id)
  ).length;
  const brandsWithCalendarPct =
    activeBrands.length > 0 ? Math.round((completeBrands / activeBrands.length) * 100) : null;

  return {
    totalCalendars: nonArchivedCals.length,
    calendarRulesCount: validCalendarRules,
    holidayDatesCount: holidayDates.size,
    dateSpecificOverridesCount: calDateOverrides + bpDateOverrides,
    completeBrands,
    totalActiveBrands: activeBrands.length,
    brandsWithCalendarPct,
  };
}

export function filterCalendars(calendars = [], { search = '', status = 'all' } = {}) {
  const q = search.trim().toLowerCase();
  return calendars.filter((c) => {
    if (status === 'active' && c.active === false) return false;
    if (status === 'inactive' && c.active !== false) return false;
    if (q) {
      const hay = [c.name, c.id, c.calendarType].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getCalendarUsage(calendarId, { brands = [], brandProcesses = [] }) {
  const brandsById = Object.fromEntries(brands.map((b) => [b.id, b]));
  const rows = [];
  const brandIds = new Set();
  const processIds = new Set();

  for (const bp of brandProcesses) {
    if (bp.active === false) continue;
    const brand = brandsById[bp.brandId];
    const resolvedCalId = bp.calendarOverrideId || brand?.defaultCalendarId;
    if (resolvedCalId !== calendarId) continue;

    brandIds.add(bp.brandId);
    if (bp.processId) processIds.add(bp.processId);
    rows.push({
      ...bp,
      assignmentSource: bp.calendarOverrideId === calendarId ? 'Explicit override' : 'Inherited default',
    });
  }

  return {
    rows,
    distinctBrands: brandIds.size,
    distinctProcesses: processIds.size,
  };
}

export function evaluateHolidayOutcome(calendar, holidayDate) {
  if (!calendar || !holidayDate) return { open: true, rule: 'Weekday rule' };
  const overrides = calendar.dateOverrides || {};
  if (Object.prototype.hasOwnProperty.call(overrides, holidayDate)) {
    return { open: Boolean(overrides[holidayDate]), rule: 'Date override' };
  }
  if (!calendar.operatesOnPublicHolidays) {
    return { open: false, rule: 'Holiday policy' };
  }
  const [y, m, d] = holidayDate.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const pyWeekday = (jsDay + 6) % 7; // Mon=0..Sun=6
  const weekdays = calendar.workingWeekdays || [0, 1, 2, 3, 4, 5, 6];
  return { open: weekdays.includes(pyWeekday), rule: 'Weekday rule' };
}

export function summarizeStaffingForUsage(usageRows = []) {
  if (usageRows.length === 0) return { staffing: '—', effort: '—' };
  const staffs = usageRows.map((r) => Number(r.minimumStaff || 0));
  const minS = Math.min(...staffs);
  const maxS = Math.max(...staffs);
  const efforts = usageRows.map((r) => Number(r.effortMinutes || 0));
  const minE = Math.min(...efforts);
  const maxE = Math.max(...efforts);
  return {
    staffing: minS === maxS ? `${minS} ${minS === 1 ? 'unit' : 'units'}` : `${minS}–${maxS} units (mixed)`,
    effort: minE === maxE ? `${minE} min/assignment` : `${minE}–${maxE} min (mixed)`,
  };
}
