/**
 * Pure calendar & status helpers for the Monthly Roster Planner.
 */

export const STATUS_META = {
  W: { code: 'W', label: 'Working', bg: '#E5F5EC', text: '#17643D', border: '#C9E9D7' },
  O: { code: 'O', label: 'Weekly off', bg: '#E4EDFC', text: '#244B91', border: '#C5D8F8' },
  L: { code: 'L', label: 'Leave', bg: '#FFF3D5', text: '#875600', border: '#F5DFAA' },
  C: { code: 'C', label: 'Comp-off', bg: '#EDE7FA', text: '#6240A0', border: '#D7CBF3' },
  H: { code: 'H', label: 'Holiday (public)', bg: '#FBE7E7', text: '#A33131', border: '#F2C9C9' },
  U: { code: 'U', label: 'Unavailable', bg: '#E9EDF1', text: '#475467', border: '#D3D9E0' },
};

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatMonthShort(year, month) {
  return `${SHORT_MONTHS[(month || 1) - 1] || month} ${year}`;
}

export function formatDateLong(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${FULL_MONTHS[(m || 1) - 1] || m} ${y}`;
}

/**
 * Generate one column descriptor per actual date in (year, month).
 * Correctly handles 28, 29 (leap year), 30, and 31-day months.
 */
export function buildMonthDays(year, month) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cols = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dt = new Date(Date.UTC(year, month - 1, day));
    const dow = dt.getUTCDay(); // 0=Sun..6=Sat
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cols.push({
      iso,
      day: String(day).padStart(2, '0'),
      weekday: SHORT_WEEKDAYS[dow],
      isWeekend: dow === 0 || dow === 6,
      isSunday: dow === 0,
    });
  }
  return cols;
}

/**
 * Index RosterDay records into a fast Map keyed by `${employeeId}::${date}`.
 */
export function indexRosterDays(days = []) {
  const map = new Map();
  for (const d of days) {
    map.set(`${d.employeeId}::${d.date}`, d);
  }
  return map;
}

/**
 * Index conflicts by `${employeeId}::${date}` for subtle cell indicators.
 */
export function indexCellConflicts(conflicts = []) {
  const map = new Map();
  for (const c of conflicts) {
    if (!c.date || !Array.isArray(c.employeeIds)) continue;
    for (const empId of c.employeeIds) {
      const key = `${empId}::${c.date}`;
      const list = map.get(key) || [];
      list.push(c);
      map.set(key, list);
    }
  }
  return map;
}

export function buildCellAriaLabel(employee, isoDate, dayRecord, conflicts = []) {
  const statusInfo = STATUS_META[dayRecord?.status] || { label: 'No record' };
  const name = employee?.fullName || dayRecord?.employeeId || 'Employee';
  const count = dayRecord?.assignments?.length || 0;
  const assignText =
    count === 0 ? 'no assignments' : count === 1 ? '1 assignment' : `${count} assignments`;
  const mins = dayRecord?.totalAssignedMinutes ?? 0;
  const cap = dayRecord?.dailyCapacityMinutes ?? 480;
  const lockText = dayRecord?.locked ? ', locked' : '';
  const conflictText =
    conflicts.length > 0 ? `, ${conflicts.length} conflict(s)` : '';
  return `${name}, ${formatDateLong(isoDate)}, ${statusInfo.label}, ${assignText}, ${mins} of ${cap} minutes allocated${lockText}${conflictText}`;
}
