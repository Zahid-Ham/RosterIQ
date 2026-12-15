export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CALENDAR_TYPE_LABELS = {
  all_days: 'All 365 days (incl. holidays)',
  except_public_holidays: 'Every day except public holidays',
  sundays_and_holidays_off: 'Sundays & public holidays off',
  custom: 'Custom weekdays',
};

export function formatWeekdays(days = []) {
  if (!Array.isArray(days) || days.length === 0) return 'None';
  return days.map((d) => WEEKDAY_LABELS[d] ?? String(d)).join(', ');
}

export function formatMinutes(minutes) {
  if (typeof minutes !== 'number' || Number.isNaN(minutes)) return '—';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m (${minutes}m)` : `${hrs}h (${minutes}m)`;
}
