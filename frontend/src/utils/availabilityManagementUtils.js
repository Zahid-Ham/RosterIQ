/**
 * Pure date-only (timezone-safe) utilities for Leave & Availability Management.
 * Reuses getMonthRange & rangesOverlap from employeeManagementUtils.js.
 */

import { getMonthRange, rangesOverlap } from './employeeManagementUtils.js';

export function shiftMonth(year, month, delta) {
  let y = year;
  let m = month + delta;
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  return { year: y, month: m };
}

export function getInclusiveDaysBetween(startIso, endIso) {
  if (!startIso) return 0;
  const end = endIso || startIso;
  if (end < startIso) return 0;
  const [y1, m1, d1] = startIso.split('-').map(Number);
  const [y2, m2, d2] = end.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / 86400000) + 1;
}

export function getIntersectionDates(startIso, endIso, rangeStart, rangeEnd) {
  const s = startIso > rangeStart ? startIso : rangeStart;
  const e = (endIso || startIso) < rangeEnd ? endIso || startIso : rangeEnd;
  if (e < s) return [];
  const out = [];
  const [y1, m1, d1] = s.split('-').map(Number);
  const [y2, m2, d2] = e.split('-').map(Number);
  let cur = Date.UTC(y1, m1 - 1, d1);
  const last = Date.UTC(y2, m2 - 1, d2);
  while (cur <= last) {
    const dt = new Date(cur);
    const pad = (n) => String(n).padStart(2, '0');
    out.push(`${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`);
    cur += 86400000;
  }
  return out;
}

export function getDistinctDaysInMonthByType(absences = [], employeeId, absenceType, year, month) {
  const { start, end } = getMonthRange(year, month);
  const dates = new Set();
  for (const ab of absences) {
    if (employeeId && ab.employeeId !== employeeId) continue;
    if (ab.absenceType !== absenceType || ab.status !== 'approved') continue;
    if (!rangesOverlap(ab.startDate || '', ab.endDate || ab.startDate || '', start, end)) continue;
    getIntersectionDates(ab.startDate, ab.endDate, start, end).forEach((d) => dates.add(d));
  }
  return dates;
}

export function computeAvailabilityDirectoryMetrics({
  employees = [],
  absences = [],
  holidays = [],
  year = 2026,
  month = 12,
}) {
  const { start, end } = getMonthRange(year, month);
  const nonArchived = employees.filter((e) => e.active !== false);
  const leaveEmpIds = new Set();
  const compOffEmpIds = new Set();
  let unavailabilityRecords = 0;

  for (const ab of absences) {
    if (ab.status !== 'approved') continue;
    if (!rangesOverlap(ab.startDate || '', ab.endDate || ab.startDate || '', start, end)) continue;
    if (ab.absenceType === 'leave') leaveEmpIds.add(ab.employeeId);
    else if (ab.absenceType === 'comp_off') compOffEmpIds.add(ab.employeeId);
    else if (ab.absenceType === 'unavailable') unavailabilityRecords += 1;
  }

  const holidayDates = new Set();
  for (const h of holidays) {
    if (h.date && h.date >= start && h.date <= end) holidayDates.add(h.date);
  }

  return {
    totalEmployees: nonArchived.length,
    employeesOnLeave: leaveEmpIds.size,
    employeesOnCompOff: compOffEmpIds.size,
    unavailabilityRecords,
    publicHolidays: holidayDates.size,
    onLeaveEmployeeIds: leaveEmpIds,
  };
}

export function computeEmployeeAvailabilitySummary({
  employee,
  absences = [],
  holidays = [],
  rosterDays = [],
  year = 2026,
  month = 12,
}) {
  const { start, end, lastDay } = getMonthRange(year, month);
  const leaveDates = getDistinctDaysInMonthByType(absences, employee?.id, 'leave', year, month);
  const compOffDates = getDistinctDaysInMonthByType(absences, employee?.id, 'comp_off', year, month);
  const unavailDates = getDistinctDaysInMonthByType(absences, employee?.id, 'unavailable', year, month);

  const monthHolidays = holidays.filter((h) => h.date && h.date >= start && h.date <= end);
  const holidayDates = new Set(monthHolidays.map((h) => h.date));
  const entitledHolidayDates = employee?.worksOnPublicHolidays
    ? new Set()
    : new Set(
        monthHolidays
          .filter((h) => !employee?.holidayCalendarId || !h.calendarId || h.calendarId === employee.holidayCalendarId)
          .map((h) => h.date)
      );

  // Union of mandatory unavailable dates (no double-counting overlaps)
  const mandatoryUnion = new Set([...leaveDates, ...compOffDates, ...unavailDates, ...entitledHolidayDates]);

  const empRosterDays = rosterDays.filter((d) => d.employeeId === employee?.id);
  const hasRoster = empRosterDays.length > 0;
  let scheduledWorkingDays = 0;
  let scheduledWeeklyOffs = 0;
  if (hasRoster) {
    for (const d of empRosterDays) {
      if (d.status === 'W') scheduledWorkingDays += 1;
      else if (d.status === 'O') scheduledWeeklyOffs += 1;
    }
  }

  return {
    hasRoster,
    workingDays: hasRoster ? scheduledWorkingDays : Math.max(lastDay - mandatoryUnion.size, 0),
    weeklyOffs: hasRoster ? scheduledWeeklyOffs : null,
    leaveDays: leaveDates.size,
    compOffDays: compOffDates.size,
    unavailableDays: unavailDates.size,
    publicHolidayCount: holidayDates.size,
    totalMandatoryUnavailableDays: mandatoryUnion.size,
    leaveDates,
    compOffDates,
    unavailDates,
    holidayDates,
    entitledHolidayDates,
    monthHolidays,
  };
}
