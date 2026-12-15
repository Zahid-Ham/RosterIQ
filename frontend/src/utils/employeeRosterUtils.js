/**
 * Pure indexed utilities for Employee View scheduling, workload, capacity,
 * monthly Monday–Sunday calendar generation, and constraint/preference summaries.
 */

export function formatDuration(minutes) {
  if (minutes == null || Number.isNaN(Number(minutes))) return '0m';
  const sign = minutes < 0 ? '-' : '';
  const abs = Math.abs(Math.round(Number(minutes)));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return `${sign}${m}m`;
  if (m === 0) return `${sign}${h}h`;
  return `${sign}${h}h ${m}m`;
}

/**
 * Build a 7-column Monday–Sunday calendar matrix for (year, month).
 * Adjacent-month dates are included as muted placeholders (`inCurrentMonth: false`).
 * Correctly aligns 28, 29 (leap year), 30, and 31-day months.
 */
export function buildMonthlyCalendarWeeks(year, month) {
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Convert JS Sun=0..Sat=6 to Mon=0..Sun=6
  const leadPad = (firstOfMonth.getUTCDay() + 6) % 7;

  const cells = [];
  for (let i = leadPad; i > 0; i -= 1) {
    const dt = new Date(Date.UTC(year, month - 1, 1 - i));
    cells.push({
      iso: dt.toISOString().slice(0, 10),
      dayNumber: dt.getUTCDate(),
      inCurrentMonth: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({
      iso,
      dayNumber: day,
      inCurrentMonth: true,
    });
  }

  const trailPad = (7 - (cells.length % 7)) % 7;
  for (let i = 1; i <= trailPad; i += 1) {
    const dt = new Date(Date.UTC(year, month, i));
    cells.push({
      iso: dt.toISOString().slice(0, 10),
      dayNumber: dt.getUTCDate(),
      inCurrentMonth: false,
    });
  }

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * Compute complete Employee View data from the single persisted roster revision.
 */
export function computeEmployeeViewData({
  employeeId,
  employees = [],
  podsById,
  brandsById,
  processesById,
  brandProcessesById,
  allocations = [],
  absences = [],
  dayMap,
  dayColumns = [],
  conflicts = [],
}) {
  const employee = employees.find((e) => e.id === employeeId) || employees[0] || null;
  if (!employee) {
    return {
      employee: null,
      pod: null,
      podLead: null,
      breakdown: { W: 0, O: 0, L: 0, C: 0, H: 0, U: 0, unknown: 0 },
      approvedAbsenceDays: 0,
      monthlyWorkloadMinutes: 0,
      monthlyCapacityMinutes: 0,
      workloadUtilizationPct: 0,
      workloadSeries: [],
      effectiveAllocations: [],
      approvedAbsences: [],
      preferredOffLabels: [],
      blockingConflicts: [],
      warningConflicts: [],
    };
  }

  const employeesById = new Map(employees.map((e) => [e.id, e]));
  const pod = podsById?.get(employee.podId) || null;
  const podLead = pod?.leadEmployeeId ? employeesById.get(pod.leadEmployeeId) || null : null;

  const breakdown = { W: 0, O: 0, L: 0, C: 0, H: 0, U: 0, unknown: 0 };
  let monthlyWorkloadMinutes = 0;
  let monthlyCapacityMinutes = 0;
  const coveredDaysByBp = new Map();

  const workloadSeries = dayColumns.map((col) => {
    const rec = dayMap?.get(`${employee.id}::${col.iso}`) || null;
    if (!rec) {
      breakdown.unknown += 1;
      return {
        date: col.iso,
        shortDay: col.day,
        status: null,
        assignedMinutes: null,
        capacityMinutes: null,
        remainingMinutes: null,
        overloadMinutes: 0,
        isOverloaded: false,
        assignmentCount: 0,
      };
    }

    if (rec.status in breakdown) breakdown[rec.status] += 1;
    else breakdown.unknown += 1;

    const assigned = Number(rec.totalAssignedMinutes || 0);
    const defaultCap = Number(rec.dailyCapacityMinutes ?? employee.dailyCapacityMinutes ?? 480);
    const availableCap = rec.status === 'W' ? defaultCap : 0;
    const remaining = availableCap - assigned;
    const overload = assigned > availableCap ? assigned - availableCap : 0;

    if (rec.status === 'W') {
      monthlyCapacityMinutes += availableCap;
    }
    monthlyWorkloadMinutes += assigned;

    for (const a of rec.assignments || []) {
      coveredDaysByBp.set(
        a.brandProcessId,
        (coveredDaysByBp.get(a.brandProcessId) || 0) + 1
      );
    }

    return {
      date: col.iso,
      shortDay: col.day,
      status: rec.status,
      assignedMinutes: assigned,
      capacityMinutes: availableCap,
      remainingMinutes: remaining,
      overloadMinutes: overload,
      isOverloaded: rec.status === 'W' && assigned > availableCap,
      assignmentCount: (rec.assignments || []).length,
    };
  });

  const monthStart = dayColumns[0]?.iso || null;
  const monthEnd = dayColumns[dayColumns.length - 1]?.iso || null;

  const effectiveAllocations = allocations
    .filter((alc) => {
      if (!alc.active || alc.employeeId !== employee.id) return false;
      if (monthEnd && alc.effectiveFrom && alc.effectiveFrom > monthEnd) return false;
      if (monthStart && alc.effectiveTo && alc.effectiveTo < monthStart) return false;
      return true;
    })
    .map((alc) => {
      const bp = brandProcessesById?.get(alc.brandProcessId);
      const brand = bp ? brandsById?.get(bp.brandId) : null;
      const proc = bp ? processesById?.get(bp.processId) : null;
      return {
        ...alc,
        brandId: bp?.brandId || '',
        brandCode: brand?.brandCode || bp?.brandId || '',
        brandName: brand?.name || bp?.brandId || '',
        brandPodId: brand?.podId || '',
        isCrossPod: Boolean(brand?.podId && brand.podId !== employee.podId),
        processId: bp?.processId || '',
        processCode: proc?.code || bp?.processId || '',
        processName: proc?.name || bp?.processId || '',
        effortMinutes: Number(bp?.effortMinutes || 0),
        assignmentMode: bp?.assignmentMode || 'flexible',
        daysCoveredInMonth: coveredDaysByBp.get(alc.brandProcessId) || 0,
      };
    })
    .sort((a, b) => {
      if (a.allocationType !== b.allocationType) {
        return a.allocationType === 'primary' ? -1 : 1;
      }
      return String(a.brandCode).localeCompare(String(b.brandCode));
    });

  const empAbsences = absences.filter(
    (ab) => ab.employeeId === employee.id && ab.status === 'approved'
  );

  const preferredOffLabels = (employee.preferredWeeklyOffDays || []).map(
    (d) => WEEKDAY_NAMES[d] || `Day ${d}`
  );

  // Deduplicated conflicts explicitly referencing this employee
  const seenCnf = new Set();
  const empConflicts = [];
  for (const c of conflicts) {
    if ((c.employeeIds || []).includes(employee.id) && !seenCnf.has(c.id)) {
      seenCnf.add(c.id);
      empConflicts.push(c);
    }
  }

  return {
    employee,
    pod,
    podLead,
    breakdown,
    approvedAbsenceDays: breakdown.L + breakdown.C,
    monthlyWorkloadMinutes,
    monthlyCapacityMinutes,
    workloadUtilizationPct:
      monthlyCapacityMinutes > 0
        ? Math.round((monthlyWorkloadMinutes / monthlyCapacityMinutes) * 1000) / 10
        : 0,
    workloadSeries,
    effectiveAllocations,
    approvedAbsences: empAbsences,
    preferredOffLabels,
    blockingConflicts: empConflicts.filter((c) => c.blocking),
    warningConflicts: empConflicts.filter((c) => !c.blocking),
  };
}
