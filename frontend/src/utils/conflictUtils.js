/**
 * Pure utilities for Conflict Resolution Center grouping, filtering,
 * summary metrics, human-readable explanations, and cross-view deep links.
 */

export const CONFLICT_TYPE_LABELS = {
  ZERO_COVERAGE: 'Zero staffing coverage',
  INSUFFICIENT_STAFFING: 'Insufficient staffing',
  EMPLOYEE_OVER_CAPACITY: 'Employee capacity exceeded',
  INCOMPATIBLE_ASSIGNMENTS: 'Incompatible assignments',
  OVERLAPPING_FIXED_SHIFTS: 'Overlapping fixed shifts',
  INVALID_ALLOCATION: 'Invalid allocation',
  MISSING_REQUIRED_SKILL: 'Missing required skill',
  ASSIGNMENT_ON_CLOSED_DAY: 'Assignment on closed day',
  ASSIGNMENT_DURING_APPROVED_LEAVE: 'Assignment during approved leave',
  ASSIGNMENT_DURING_COMP_OFF: 'Assignment during comp-off',
  ASSIGNMENT_DURING_UNAVAILABILITY: 'Assignment during unavailability',
  EMPLOYEE_HOLIDAY_VIOLATION: 'Employee holiday entitlement violation',
  WEEKLY_REST_VIOLATION: 'Mandatory weekly rest violation',
  LOCKED_DECISION_CONFLICT: 'Locked decision conflict',
  MULTI_BRAND_IMPACT: 'Multi-brand impact',
  PREFERENCE_VIOLATION: 'Preferred weekly off not met',
  STALE_CONFIGURATION: 'Stale configuration',
  INVALID_CONFIGURATION: 'Invalid configuration',
  MISSING_EMPLOYEE_DATE: 'Missing employee date',
  DUPLICATE_ASSIGNMENT: 'Duplicate assignment',
};

export function getConflictTypeLabel(type) {
  if (!type) return 'Scheduling finding';
  return CONFLICT_TYPE_LABELS[type] || String(type).replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
}

export function isBlockingConflict(conflict) {
  return Boolean(conflict?.blocking);
}

export function deduplicateConflicts(conflicts = []) {
  const seen = new Set();
  const out = [];
  for (const c of conflicts) {
    if (!c?.id || seen.has(c.id)) continue;
    seen.add(c.id);
    out.push(c);
  }
  return out;
}

export function computeConflictSummary(conflicts = [], rosterMetrics = null, brandProcessesById = {}) {
  const unique = deduplicateConflicts(conflicts);
  let blocking = 0;
  let warnings = 0;
  const empIds = new Set();
  const brandIds = new Set();
  const processIds = new Set();

  for (const c of unique) {
    if (isBlockingConflict(c)) blocking += 1;
    else warnings += 1;
    (c.employeeIds || []).forEach((id) => empIds.add(id));
    (c.brandIds || []).forEach((id) => brandIds.add(id));
    (c.brandProcessIds || []).forEach((bpId) => {
      const bp = brandProcessesById[bpId];
      if (bp?.processId) processIds.add(bp.processId);
      if (bp?.brandId) brandIds.add(bp.brandId);
    });
  }

  return {
    totalConflicts: unique.length,
    blockingConflicts: blocking,
    preferenceWarnings: warnings,
    coveragePercentage: rosterMetrics?.coveragePercentage ?? null,
    affectedEmployees: empIds.size,
    affectedBrands: brandIds.size,
    affectedProcesses: processIds.size,
  };
}

export function formatDisplayDate(isoDate) {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    weekday: 'short',
    timeZone: 'UTC',
  });
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getConflictSubtitle(conflict, lookups) {
  const { brandsById, processesById, brandProcessesById, employeesById } = lookups;
  const parts = [];
  const empId = conflict?.employeeIds?.[0];
  const bpId = conflict?.brandProcessIds?.[0];
  const brandId = conflict?.brandIds?.[0] || brandProcessesById[bpId]?.brandId;
  const processId = brandProcessesById[bpId]?.processId;

  if (empId && employeesById[empId]) {
    parts.push(employeesById[empId].employeeCode || employeesById[empId].fullName);
  }
  if (brandId && brandsById[brandId]) {
    parts.push(brandsById[brandId].brandCode || brandsById[brandId].name);
  }
  if (processId && processesById[processId]) {
    parts.push(processesById[processId].code || processesById[processId].name);
  }
  if (conflict?.date) {
    parts.push(formatShortDate(conflict.date));
  } else if (conflict?.endDate) {
    parts.push(formatShortDate(conflict.endDate));
  }
  return parts.join(' · ') || conflict?.id || 'Roster finding';
}

export function filterConflicts(conflicts = [], filters = {}, lookups = {}) {
  const unique = deduplicateConflicts(conflicts);
  const { search = '', severity = 'all', conflictType = 'all', brandId = 'all', processId = 'all', podId = 'all', date = '' } = filters;
  const { brandsById = {}, processesById = {}, brandProcessesById = {}, employeesById = {}, podsById = {} } = lookups;
  const q = search.trim().toLowerCase();

  return unique.filter((c) => {
    if (severity === 'blocking' && !isBlockingConflict(c)) return false;
    if (severity === 'warning' && isBlockingConflict(c)) return false;
    if (conflictType !== 'all' && c.conflictType !== conflictType) return false;
    if (date && c.date !== date) return false;

    const cBrandIds = new Set(c.brandIds || []);
    const cProcessIds = new Set();
    const cPodIds = new Set();
    (c.brandProcessIds || []).forEach((bpId) => {
      const bp = brandProcessesById[bpId];
      if (bp?.brandId) cBrandIds.add(bp.brandId);
      if (bp?.processId) cProcessIds.add(bp.processId);
    });
    cBrandIds.forEach((bid) => {
      const pod = brandsById[bid]?.podId;
      if (pod) cPodIds.add(pod);
    });
    (c.employeeIds || []).forEach((eid) => {
      const pod = employeesById[eid]?.podId;
      if (pod) cPodIds.add(pod);
    });

    if (brandId !== 'all' && !cBrandIds.has(brandId)) return false;
    if (processId !== 'all' && !cProcessIds.has(processId)) return false;
    if (podId !== 'all' && !cPodIds.has(podId)) return false;

    if (q) {
      const haystack = [
        c.id,
        c.title,
        c.description,
        getConflictTypeLabel(c.conflictType),
        ...(c.employeeIds || []).flatMap((eid) => {
          const e = employeesById[eid];
          return e ? [e.fullName, e.employeeCode] : [eid];
        }),
        ...Array.from(cBrandIds).flatMap((bid) => {
          const b = brandsById[bid];
          return b ? [b.name, b.brandCode] : [bid];
        }),
        ...Array.from(cProcessIds).flatMap((pid) => {
          const p = processesById[pid];
          return p ? [p.name, p.code] : [pid];
        }),
        ...Array.from(cPodIds).map((id) => podsById[id]?.name || id),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function buildRosterViewLinks({ year, month, rosterId, conflict, brandProcessesById = {}, brandsById = {}, employeesById = {} }) {
  const base = `/app/rosters?year=${year}&month=${month}&rosterId=${encodeURIComponent(rosterId || '')}`;
  const bpId = conflict?.brandProcessIds?.[0];
  const bp = bpId ? brandProcessesById[bpId] : null;
  const brandId = conflict?.brandIds?.[0] || bp?.brandId || null;
  const processId = bp?.processId || null;
  const employeeId = conflict?.employeeIds?.[0] || null;
  const podId = (brandId && brandsById[brandId]?.podId) || (employeeId && employeesById[employeeId]?.podId) || null;
  const dateParam = conflict?.date ? `&date=${encodeURIComponent(conflict.date)}` : '';

  return {
    company: `${base}&view=company`,
    pod: podId ? `${base}&view=pod&podId=${encodeURIComponent(podId)}${dateParam}` : `${base}&view=pod`,
    brand: brandId ? `${base}&view=brand&brandId=${encodeURIComponent(brandId)}${dateParam}` : null,
    process: processId ? `${base}&view=process&processId=${encodeURIComponent(processId)}${dateParam}` : null,
    employee: employeeId ? `${base}&view=employee&employeeId=${encodeURIComponent(employeeId)}${dateParam}` : null,
  };
}
