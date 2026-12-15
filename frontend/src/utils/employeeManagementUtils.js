/**
 * Pure utilities for Employee Management directory metrics, filtering, sorting,
 * effective allocation classification, availability overlap, pod lead checks,
 * and monthly roster summary (reusing employeeRosterUtils semantics).
 */

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getMonthRange(year, month) {
  const pad = (n) => String(n).padStart(2, '0');
  const start = `${year}-${pad(month)}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${pad(month)}-${pad(lastDay)}`;
  return { start, end, lastDay };
}

export function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  const effectiveAEnd = aEnd || '9999-12-31';
  const effectiveBEnd = bEnd || '9999-12-31';
  return aStart <= effectiveBEnd && bStart <= effectiveAEnd;
}

export function isAllocationEffectiveOnDate(alc, isoDate) {
  if (!alc || alc.active === false) return false;
  if (alc.effectiveFrom && isoDate < alc.effectiveFrom) return false;
  if (alc.effectiveTo && isoDate > alc.effectiveTo) return false;
  return true;
}

export function getAllocationStatus(alc, referenceDate) {
  if (alc.active === false) return 'inactive';
  if (alc.effectiveFrom && referenceDate < alc.effectiveFrom) return 'upcoming';
  if (alc.effectiveTo && referenceDate > alc.effectiveTo) return 'expired';
  return 'effective';
}

export function computeEmployeeDirectoryMetrics({
  employees = [],
  allocations = [],
  absences = [],
  year = 2026,
  month = 12,
}) {
  const { start, end } = getMonthRange(year, month);
  const nonArchived = employees.filter((e) => e.active !== false);
  const activeEmps = nonArchived.filter(
    (e) => !e.employmentStatus || e.employmentStatus === 'active'
  );

  const onLeaveEmpIds = new Set();
  let unavailabilityRecords = 0;

  for (const ab of absences) {
    if (ab.status === 'rejected' || ab.status === 'cancelled') continue;
    if (!rangesOverlap(ab.startDate || '', ab.endDate || ab.startDate || '', start, end)) continue;
    if (ab.absenceType === 'leave' && ab.status === 'approved') {
      onLeaveEmpIds.add(ab.employeeId);
    } else if (ab.absenceType === 'unavailable' && ab.status === 'approved') {
      unavailabilityRecords += 1;
    }
  }

  const empsWithEffectiveAlloc = new Set();
  for (const alc of allocations) {
    if (alc.active === false) continue;
    if (rangesOverlap(alc.effectiveFrom || '0000-01-01', alc.effectiveTo || '9999-12-31', start, end)) {
      empsWithEffectiveAlloc.add(alc.employeeId);
    }
  }

  const allocatedActiveCount = activeEmps.filter((e) => empsWithEffectiveAlloc.has(e.id)).length;
  const allocationCoveragePct =
    activeEmps.length > 0 ? Math.round((allocatedActiveCount / activeEmps.length) * 100) : null;

  return {
    totalEmployees: nonArchived.length,
    activeEmployees: activeEmps.length,
    onLeaveCount: onLeaveEmpIds.size,
    onLeaveEmployeeIds: onLeaveEmpIds,
    unavailabilityRecords,
    allocationCoveragePct,
  };
}

export function filterEmployees(
  employees = [],
  { search = '', podId = '', status = 'active', role = '' } = {},
  podsById = {}
) {
  const q = search.trim().toLowerCase();
  return employees.filter((e) => {
    if (status === 'active' && e.active === false) return false;
    if (status === 'archived' && e.active !== false) return false;
    if (podId && e.podId !== podId) return false;
    if (role && (e.designation || '') !== role) return false;
    if (q) {
      const podName = podsById[e.podId]?.name || '';
      const hay = [
        e.fullName,
        e.employeeCode,
        e.email,
        e.designation,
        podName,
        ...(e.skills || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function sortEmployees(employees = [], sortKey = 'employeeCode', sortDir = 'asc', podsById = {}) {
  const copy = [...employees];
  const mult = sortDir === 'desc' ? -1 : 1;
  copy.sort((a, b) => {
    if (sortKey === 'dailyCapacityMinutes') {
      return ((Number(a.dailyCapacityMinutes) || 0) - (Number(b.dailyCapacityMinutes) || 0)) * mult;
    }
    if (sortKey === 'pod') {
      const pa = podsById[a.podId]?.name || a.podId || '';
      const pb = podsById[b.podId]?.name || b.podId || '';
      return pa.localeCompare(pb) * mult;
    }
    const va = String(a[sortKey] || '');
    const vb = String(b[sortKey] || '');
    return va.localeCompare(vb, undefined, { numeric: true }) * mult;
  });
  return copy;
}

export function getEmployeePodLeadInfo(employee, podsById = {}, employeesById = {}) {
  if (!employee?.podId) return { podName: 'Unassigned', leadName: 'Unassigned', isPodLead: false };
  const pod = podsById[employee.podId];
  if (!pod) return { podName: employee.podId, leadName: 'Unassigned', isPodLead: false };
  const isPodLead = pod.leadEmployeeId === employee.id;
  const lead = pod.leadEmployeeId ? employeesById[pod.leadEmployeeId] : null;
  return {
    podName: pod.name || pod.id,
    leadName: lead ? lead.fullName : pod.leadEmployeeId || 'Unassigned',
    isPodLead,
  };
}

export function computeEmployeeMonthSummary(employeeDays = []) {
  if (!employeeDays.length) return null;
  let workingDays = 0;
  let weeklyOffs = 0;
  let approvedAbsences = 0;
  let holidayOffs = 0;
  let scheduledMinutes = 0;
  let availableCapacityMinutes = 0;

  for (const d of employeeDays) {
    if (d.status === 'W') {
      workingDays += 1;
      availableCapacityMinutes += Number(d.dailyCapacityMinutes || 480);
    } else if (d.status === 'O') {
      weeklyOffs += 1;
    } else if (d.status === 'L' || d.status === 'C' || d.status === 'U') {
      approvedAbsences += 1;
    } else if (d.status === 'H') {
      holidayOffs += 1;
    }
    scheduledMinutes += Number(d.totalAssignedMinutes || 0);
  }

  const utilizationPct =
    availableCapacityMinutes > 0
      ? Number(((scheduledMinutes / availableCapacityMinutes) * 100).toFixed(1))
      : 0;

  return {
    workingDays,
    weeklyOffs,
    approvedAbsences,
    holidayOffs,
    scheduledMinutes,
    availableCapacityMinutes,
    utilizationPct,
    isOverloaded: scheduledMinutes > availableCapacityMinutes,
  };
}
