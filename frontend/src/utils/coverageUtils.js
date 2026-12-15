/**
 * Pure indexed pod-level metrics, primary-brand mapping, cross-pod support,
 * and brand-process coverage aggregation utilities.
 *
 * All calculations operate on the single persisted roster revision loaded by
 * useRosterWorkspace so Company View and Pod View never diverge.
 */

export const HEATMAP_META = {
  covered: { label: 'Covered', bg: '#73C493', border: '#5FB581', text: '#14532D' },
  understaffed: { label: 'Partial', bg: '#F2C166', border: '#DFAA46', text: '#7C4D00' },
  uncovered: { label: 'Uncovered', bg: '#E87C7C', border: '#D45D5D', text: '#7F1D1D' },
  closed: { label: 'Closed', bg: '#E9EDF1', border: '#D7DDE3', text: '#667085' },
  unknown: { label: 'Unknown', bg: '#FFFFFF', border: '#94A3B8', text: '#475467' },
};

/**
 * Index coverage records by `${brandProcessId}::${date}`.
 */
export function indexCoverageRecords(coverage = []) {
  const map = new Map();
  for (const row of coverage) {
    map.set(`${row.brandProcessId}::${row.date}`, row);
  }
  return map;
}

/**
 * Return distinct active primary brand objects for an employee from effective allocations.
 * Never includes backup allocations.
 */
export function getEmployeePrimaryBrands(
  employeeId,
  allocations = [],
  brandProcessesById,
  brandsById,
  refStart = null,
  refEnd = null
) {
  const seen = new Set();
  const result = [];
  for (const alc of allocations) {
    if (!alc.active || alc.employeeId !== employeeId) continue;
    if (alc.allocationType !== 'primary') continue;
    if (refEnd && alc.effectiveFrom && alc.effectiveFrom > refEnd) continue;
    if (refStart && alc.effectiveTo && alc.effectiveTo < refStart) continue;
    const bp = brandProcessesById.get(alc.brandProcessId);
    if (!bp || seen.has(bp.brandId)) continue;
    seen.add(bp.brandId);
    const brand = brandsById.get(bp.brandId);
    if (brand) result.push(brand);
  }
  result.sort((a, b) => String(a.brandCode || a.name).localeCompare(String(b.brandCode || b.name)));
  return result;
}

/**
 * Compute pod-level summary metrics, distinct conflicts, and brand-process
 * coverage rows with monthly heatmap cells and cross-pod support detection.
 */
export function computePodViewData({
  podId,
  employees = [],
  brands = [],
  processesById,
  brandProcesses = [],
  coverage = [],
  conflicts = [],
  dayMap,
  dayColumns = [],
  availabilityDate,
}) {
  const podEmployees = employees.filter((e) => e.podId === podId && e.active !== false);
  const podEmployeeIds = new Set(podEmployees.map((e) => e.id));

  // Distinct active brands owned by this pod
  const podBrands = brands.filter((b) => b.podId === podId && b.active !== false);
  const podBrandIds = new Set(podBrands.map((b) => b.id));
  const brandsById = new Map(brands.map((b) => [b.id, b]));

  // Owned brand-processes for this pod
  const podBrandProcesses = brandProcesses
    .filter((bp) => podBrandIds.has(bp.brandId) && bp.active !== false)
    .sort((a, b) => {
      const ba = brandsById.get(a.brandId)?.brandCode || a.brandId;
      const bb = brandsById.get(b.brandId)?.brandCode || b.brandId;
      if (ba !== bb) return ba.localeCompare(bb);
      const pa = processesById.get(a.processId)?.code || a.processId;
      const pb = processesById.get(b.processId)?.code || b.processId;
      return pa.localeCompare(pb);
    });
  const podBpIds = new Set(podBrandProcesses.map((bp) => bp.id));

  const covMap = indexCoverageRecords(coverage);

  let totalRequired = 0;
  let totalFulfilled = 0;
  let totalShortfall = 0;

  const bpRows = podBrandProcesses.map((bp) => {
    const brand = brandsById.get(bp.brandId);
    const process = processesById.get(bp.processId);
    let requiredTotal = 0;
    let fulfilledTotal = 0;
    let assignedTotal = 0;
    let shortfallTotal = 0;
    let externalSupportDays = 0;

    const cells = dayColumns.map((col) => {
      const rec = covMap.get(`${bp.id}::${col.iso}`);
      if (!rec) {
        return {
          date: col.iso,
          status: 'unknown',
          operating: false,
          required: 0,
          actual: 0,
          fulfilled: 0,
          shortfall: 0,
          coveragePct: null,
          assignedEmployeeIds: [],
          hasExternalSupport: false,
        };
      }
      const req = Number(rec.requiredStaff || 0);
      const actual = Number(rec.actualStaff || 0);
      const operating = Boolean(rec.operating) && req > 0;
      const ful = operating ? Math.min(actual, req) : 0;
      const short = operating ? Math.max(0, req - actual) : 0;
      const empIds = rec.assignedEmployeeIds || [];
      const hasExternal = operating && empIds.some((eid) => !podEmployeeIds.has(eid));

      if (operating) {
        requiredTotal += req;
        fulfilledTotal += ful;
        assignedTotal += actual;
        shortfallTotal += short;
        if (hasExternal) externalSupportDays += 1;
      }

      const status = !operating
        ? 'closed'
        : short === 0
        ? 'covered'
        : actual === 0
        ? 'uncovered'
        : 'understaffed';

      return {
        date: col.iso,
        status,
        operating,
        required: req,
        actual,
        fulfilled: ful,
        shortfall: short,
        coveragePct: operating ? Math.round((ful / req) * 1000) / 10 : null,
        assignedEmployeeIds: empIds,
        hasExternalSupport: hasExternal,
      };
    });

    totalRequired += requiredTotal;
    totalFulfilled += fulfilledTotal;
    totalShortfall += shortfallTotal;

    return {
      bpId: bp.id,
      brandId: bp.brandId,
      brandCode: brand?.brandCode || bp.brandId,
      brandName: brand?.name || bp.brandId,
      processId: bp.processId,
      processCode: process?.code || bp.processId,
      processName: process?.name || bp.processId,
      requiredTotal,
      fulfilledTotal,
      assignedTotal,
      shortfallTotal,
      externalSupportDays,
      coveragePct:
        requiredTotal > 0 ? Math.round((fulfilledTotal / requiredTotal) * 1000) / 10 : null,
      cells,
    };
  });

  // Daily availability on the selected availabilityDate
  let availableCount = 0;
  if (availabilityDate) {
    for (const emp of podEmployees) {
      const rec = dayMap.get(`${emp.id}::${availabilityDate}`);
      if (rec && rec.status === 'W') availableCount += 1;
    }
  }

  // Distinct conflicts relevant to this pod (employee, brand, or owned brand-process)
  const relevantConflictIds = new Set();
  const podConflicts = [];
  for (const c of conflicts) {
    const matchesEmp = (c.employeeIds || []).some((eid) => podEmployeeIds.has(eid));
    const matchesBrand = (c.brandIds || []).some((bid) => podBrandIds.has(bid));
    const matchesBp = (c.brandProcessIds || []).some((bpid) => podBpIds.has(bpid));
    if ((matchesEmp || matchesBrand || matchesBp) && !relevantConflictIds.has(c.id)) {
      relevantConflictIds.add(c.id);
      podConflicts.push(c);
    }
  }

  const blockingConflicts = podConflicts.filter((c) => c.blocking);
  const warningConflicts = podConflicts.filter((c) => !c.blocking);

  return {
    podEmployees,
    podEmployeeIds,
    podBrands,
    podBrandIds,
    podBrandProcesses,
    totalRequired,
    totalFulfilled,
    totalShortfall,
    coveragePct:
      totalRequired > 0 ? Math.round((totalFulfilled / totalRequired) * 1000) / 10 : null,
    dailyAvailability: {
      available: availableCount,
      total: podEmployees.length,
      date: availabilityDate,
    },
    blockingConflicts,
    warningConflicts,
    bpRows,
  };
}

export function formatCoveragePct(pct) {
  if (pct == null || Number.isNaN(pct)) return 'N/A';
  return `${Number(pct).toFixed(Number(pct) % 1 === 0 ? 0 : 1)}%`;
}

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Produce human-readable operating days & holiday policy labels from an OperatingCalendar record.
 */
export function summarizeCalendarRule(calendar) {
  if (!calendar) {
    return {
      operatingDaysLabel: 'Not configured',
      holidayPolicyLabel: 'Unknown',
      summaryLabel: 'Calendar not configured',
    };
  }
  const days = [...new Set(calendar.workingWeekdays || [])].sort((a, b) => a - b);
  let operatingDaysLabel;
  if (days.length === 7) operatingDaysLabel = 'Daily';
  else if (days.length === 6 && !days.includes(6)) operatingDaysLabel = 'Mon – Sat';
  else if (days.length === 5 && !days.includes(5) && !days.includes(6)) operatingDaysLabel = 'Mon – Fri';
  else if (days.length === 0) operatingDaysLabel = 'None';
  else operatingDaysLabel = days.map((d) => WEEKDAY_SHORT[d] || d).join(', ');

  const holidayPolicyLabel = calendar.operatesOnPublicHolidays
    ? 'Operates (holidays included)'
    : 'Closed on public holidays';

  const summaryLabel =
    days.length === 7 && calendar.operatesOnPublicHolidays
      ? 'Daily (including holidays)'
      : days.length === 7
      ? 'Daily (except holidays)'
      : `${operatingDaysLabel} (${calendar.operatesOnPublicHolidays ? 'incl. holidays' : 'excl. holidays'})`;

  return { operatingDaysLabel, holidayPolicyLabel, summaryLabel };
}

/**
 * Compute complete Brand View projection from the single persisted roster revision.
 */
export function computeBrandViewData({
  brandId,
  brands = [],
  podsById,
  employees = [],
  processesById,
  brandProcesses = [],
  allocations = [],
  calendars = [],
  coverage = [],
  conflicts = [],
  dayMap,
  dayColumns = [],
  selectedDate,
}) {
  const brand = brands.find((b) => b.id === brandId) || brands[0] || null;
  if (!brand) {
    return {
      brand: null,
      pod: null,
      operatingRuleSummary: 'No brand selected',
      bpRows: [],
      resources: [],
      operatingRules: [],
      primaryCount: 0,
      backupCount: 0,
      totalRequired: 0,
      totalFulfilled: 0,
      totalAssigned: 0,
      totalShortfall: 0,
      coveragePct: null,
      blockingConflicts: [],
      warningConflicts: [],
    };
  }

  const pod = podsById?.get(brand.podId) || null;
  const calendarsById = new Map(calendars.map((c) => [c.id, c]));
  const employeesById = new Map(employees.map((e) => [e.id, e]));
  const covMap = indexCoverageRecords(coverage);

  const ownedBps = brandProcesses
    .filter((bp) => bp.brandId === brand.id && bp.active !== false)
    .sort((a, b) => {
      const pa = processesById?.get(a.processId)?.code || a.processId;
      const pb = processesById?.get(b.processId)?.code || b.processId;
      return pa.localeCompare(pb);
    });
  const ownedBpIds = new Set(ownedBps.map((bp) => bp.id));
  const podEmployeeIds = new Set(
    employees.filter((e) => e.podId === brand.podId && e.active !== false).map((e) => e.id)
  );

  // Determine brand-level operating rule summary
  const effectiveCalIds = new Set(
    ownedBps.map((bp) => bp.calendarOverrideId || brand.defaultCalendarId).filter(Boolean)
  );
  let operatingRuleSummary = 'No active processes';
  if (effectiveCalIds.size === 1) {
    const onlyCalId = Array.from(effectiveCalIds)[0];
    operatingRuleSummary = summarizeCalendarRule(calendarsById.get(onlyCalId)).summaryLabel;
  } else if (effectiveCalIds.size > 1) {
    operatingRuleSummary = 'Mixed process-specific rules';
  } else if (brand.defaultCalendarId) {
    operatingRuleSummary = summarizeCalendarRule(calendarsById.get(brand.defaultCalendarId)).summaryLabel;
  }

  let totalRequired = 0;
  let totalFulfilled = 0;
  let totalAssigned = 0;
  let totalShortfall = 0;

  const bpRows = ownedBps.map((bp) => {
    const proc = processesById?.get(bp.processId);
    let requiredTotal = 0;
    let fulfilledTotal = 0;
    let assignedTotal = 0;
    let shortfallTotal = 0;

    const cells = dayColumns.map((col) => {
      const rec = covMap.get(`${bp.id}::${col.iso}`);
      if (!rec) {
        return {
          date: col.iso,
          status: 'unknown',
          operating: false,
          required: 0,
          actual: 0,
          fulfilled: 0,
          shortfall: 0,
          overstaffed: false,
          coveragePct: null,
          assignedEmployeeIds: [],
          hasExternalSupport: false,
        };
      }
      const req = Number(rec.requiredStaff || 0);
      const actual = Number(rec.actualStaff || 0);
      const operating = Boolean(rec.operating) && req > 0;
      const ful = operating ? Math.min(actual, req) : 0;
      const short = operating ? Math.max(0, req - actual) : 0;
      const empIds = rec.assignedEmployeeIds || [];
      const hasExternal = operating && empIds.some((eid) => !podEmployeeIds.has(eid));

      if (operating) {
        requiredTotal += req;
        fulfilledTotal += ful;
        assignedTotal += actual;
        shortfallTotal += short;
      }

      const status = !operating
        ? 'closed'
        : short === 0
        ? 'covered'
        : actual === 0
        ? 'uncovered'
        : 'understaffed';

      return {
        date: col.iso,
        status,
        operating,
        required: req,
        actual,
        fulfilled: ful,
        shortfall: short,
        overstaffed: operating && actual > req,
        coveragePct: operating ? Math.round((ful / req) * 1000) / 10 : null,
        assignedEmployeeIds: empIds,
        hasExternalSupport: hasExternal,
      };
    });

    totalRequired += requiredTotal;
    totalFulfilled += fulfilledTotal;
    totalAssigned += assignedTotal;
    totalShortfall += shortfallTotal;

    return {
      bpId: bp.id,
      brandId: brand.id,
      brandCode: brand.brandCode || brand.id,
      brandName: brand.name || brand.id,
      processId: bp.processId,
      processCode: proc?.code || bp.processId,
      processName: proc?.name || bp.processId,
      requiredTotal,
      fulfilledTotal,
      assignedTotal,
      shortfallTotal,
      coveragePct:
        requiredTotal > 0 ? Math.round((fulfilledTotal / requiredTotal) * 1000) / 10 : null,
      cells,
    };
  });

  // Operating rules table (one row per owned brand-process)
  const operatingRules = ownedBps.map((bp) => {
    const proc = processesById?.get(bp.processId);
    const calId = bp.calendarOverrideId || brand.defaultCalendarId;
    const cal = calendarsById.get(calId) || null;
    const summary = summarizeCalendarRule(cal);
    const weekdayOverrides = bp.weekdayStaffOverrides || {};
    const dateOverrides = bp.dateStaffOverrides || {};

    let effectiveMinStaff = Number(bp.minimumStaff ?? 1);
    let overrideNote = '';
    if (selectedDate && selectedDate in dateOverrides) {
      effectiveMinStaff = Number(dateOverrides[selectedDate]);
      overrideNote = `Date override (${selectedDate})`;
    } else if (selectedDate) {
      const dow = new Date(`${selectedDate}T00:00:00Z`).getUTCDay();
      const monIndex = String((dow + 6) % 7);
      if (monIndex in weekdayOverrides) {
        effectiveMinStaff = Number(weekdayOverrides[monIndex]);
        overrideNote = `Weekday override (${WEEKDAY_SHORT[(dow + 6) % 7]})`;
      }
    }
    const weekdayCount = Object.keys(weekdayOverrides).length;
    const dateCount = Object.keys(dateOverrides).length;

    return {
      bpId: bp.id,
      processCode: proc?.code || bp.processId,
      processName: proc?.name || bp.processId,
      calendarId: calId,
      calendarName: cal?.name || calId || 'Unconfigured',
      calendarSource: bp.calendarOverrideId ? 'Process override' : 'Inherits brand',
      operatingDaysLabel: summary.operatingDaysLabel,
      holidayPolicyLabel: summary.holidayPolicyLabel,
      defaultMinStaff: Number(bp.minimumStaff ?? 1),
      effectiveMinStaff,
      overrideNote,
      weekdayOverrides,
      dateOverrides,
      dateExceptions: cal?.dateOverrides || {},
      hasVariations: weekdayCount > 0 || dateCount > 0,
      assignmentMode: bp.assignmentMode || 'flexible',
      effortMinutes: bp.effortMinutes,
      shiftStart: bp.shiftStart,
      shiftEnd: bp.shiftEnd,
    };
  });

  // Assigned resources (distinct employees with effective primary or backup allocations)
  const monthStart = dayColumns[0]?.iso || null;
  const monthEnd = dayColumns[dayColumns.length - 1]?.iso || null;
  const resourceMap = new Map();

  for (const alc of allocations) {
    if (!alc.active || !ownedBpIds.has(alc.brandProcessId)) continue;
    if (monthEnd && alc.effectiveFrom && alc.effectiveFrom > monthEnd) continue;
    if (monthStart && alc.effectiveTo && alc.effectiveTo < monthStart) continue;
    const emp = employeesById.get(alc.employeeId);
    if (!emp || emp.active === false) continue;

    let entry = resourceMap.get(emp.id);
    if (!entry) {
      entry = {
        employee: emp,
        roles: new Set(),
        processCodes: new Set(),
        roleByProcess: [],
      };
      resourceMap.set(emp.id, entry);
    }
    const bp = ownedBps.find((x) => x.id === alc.brandProcessId);
    const procCode = bp ? processesById?.get(bp.processId)?.code || bp.processId : '';
    entry.roles.add(alc.allocationType);
    if (procCode) {
      entry.processCodes.add(procCode);
      entry.roleByProcess.push(`${procCode} (${alc.allocationType})`);
    }
  }

  let primaryCount = 0;
  let backupCount = 0;
  const resources = Array.from(resourceMap.values())
    .map((entry) => {
      const hasPrimary = entry.roles.has('primary');
      const hasBackup = entry.roles.has('backup');
      if (hasPrimary) primaryCount += 1;
      if (hasBackup && !hasPrimary) backupCount += 1;
      const role = hasPrimary && hasBackup ? 'Mixed' : hasPrimary ? 'Primary' : 'Backup';

      const dayRec = selectedDate ? dayMap?.get(`${entry.employee.id}::${selectedDate}`) || null : null;
      const brandEffortMinutes = dayRec
        ? (dayRec.assignments || [])
            .filter((a) => a.brandId === brand.id)
            .reduce((acc, a) => acc + Number(a.effortMinutes || 0), 0)
        : 0;
      const totalDayEffort = dayRec ? Number(dayRec.totalAssignedMinutes || 0) : 0;
      const otherBrandEffort = Math.max(0, totalDayEffort - brandEffortMinutes);

      return {
        employee: entry.employee,
        role,
        hasPrimary,
        hasBackup,
        processCodes: Array.from(entry.processCodes).sort(),
        roleByProcess: entry.roleByProcess,
        dayRecord: dayRec,
        brandEffortMinutes,
        totalDayEffort,
        otherBrandEffort,
        remainingCapacity: dayRec
          ? Number(dayRec.remainingCapacityMinutes ?? (dayRec.dailyCapacityMinutes - totalDayEffort))
          : Number(entry.employee.dailyCapacityMinutes || 480),
        availabilityStatus: dayRec?.status || null,
      };
    })
    .sort((a, b) => {
      const order = { Primary: 0, Mixed: 1, Backup: 2 };
      if (order[a.role] !== order[b.role]) return order[a.role] - order[b.role];
      return a.employee.fullName.localeCompare(b.employee.fullName);
    });

  // Deduplicated conflicts affecting this brand
  const seenCnf = new Set();
  const brandConflicts = [];
  for (const c of conflicts) {
    const matchBrand = (c.brandIds || []).includes(brand.id);
    const matchBp = (c.brandProcessIds || []).some((id) => ownedBpIds.has(id));
    if ((matchBrand || matchBp) && !seenCnf.has(c.id)) {
      seenCnf.add(c.id);
      brandConflicts.push(c);
    }
  }

  return {
    brand,
    pod,
    operatingRuleSummary,
    bpRows,
    resources,
    operatingRules,
    primaryCount,
    backupCount,
    totalRequired,
    totalFulfilled,
    totalAssigned,
    totalShortfall,
    coveragePct:
      totalRequired > 0 ? Math.round((totalFulfilled / totalRequired) * 1000) / 10 : null,
    blockingConflicts: brandConflicts.filter((c) => c.blocking),
    warningConflicts: brandConflicts.filter((c) => !c.blocking),
  };
}

/**
 * Compute complete Process View projection across all brands using the selected process.
 * Strictly caps fulfilled = min(actual, required) per brand-process-day BEFORE aggregation
 * so overstaffing on one brand never compensates for understaffing on another.
 */
export function computeProcessViewData({
  processId,
  processes = [],
  brands = [],
  podsById,
  employees = [],
  brandProcesses = [],
  calendars = [],
  coverage = [],
  conflicts = [],
  dayColumns = [],
}) {
  const defaultProc =
    processes.find((p) => p.code === 'CS') || processes[0] || null;
  const selectedProcess =
    processes.find((p) => p.id === processId) || defaultProc;

  if (!selectedProcess) {
    return {
      process: null,
      brandRows: [],
      dailyDemandSeries: [],
      shortages: [],
      pods: [],
      activeBrandCount: 0,
      operatingRuleSummary: 'No process selected',
      minStaffSummary: '—',
      effortSummary: '—',
      totalRequired: 0,
      totalFulfilled: 0,
      totalAssigned: 0,
      totalShortfall: 0,
      coveragePct: null,
      blockingConflicts: [],
      warningConflicts: [],
    };
  }

  const brandsById = new Map(brands.map((b) => [b.id, b]));
  const calendarsById = new Map(calendars.map((c) => [c.id, c]));
  const covMap = indexCoverageRecords(coverage);

  const matchingBps = brandProcesses
    .filter((bp) => bp.processId === selectedProcess.id && bp.active !== false)
    .sort((a, b) => {
      const ba = brandsById.get(a.brandId)?.brandCode || a.brandId;
      const bb = brandsById.get(b.brandId)?.brandCode || b.brandId;
      return ba.localeCompare(bb);
    });
  const matchingBpIds = new Set(matchingBps.map((bp) => bp.id));

  // Dynamic identity summaries (never fabricate a uniform value when brands differ)
  const calIds = new Set(
    matchingBps
      .map((bp) => bp.calendarOverrideId || brandsById.get(bp.brandId)?.defaultCalendarId)
      .filter(Boolean)
  );
  let operatingRuleSummary = 'Not configured';
  if (calIds.size === 1) {
    operatingRuleSummary = summarizeCalendarRule(
      calendarsById.get(Array.from(calIds)[0])
    ).summaryLabel;
  } else if (calIds.size > 1) {
    operatingRuleSummary = 'Vary by brand';
  }

  const minStaffVals = matchingBps.map((bp) => Number(bp.minimumStaff ?? 1));
  const minStaffSummary =
    minStaffVals.length === 0
      ? '—'
      : Math.min(...minStaffVals) === Math.max(...minStaffVals)
      ? `${minStaffVals[0]} per brand`
      : `${Math.min(...minStaffVals)}–${Math.max(...minStaffVals)} units`;

  const effortVals = matchingBps.map((bp) => Number(bp.effortMinutes ?? 0)).filter((v) => v > 0);
  const effortSummary =
    effortVals.length === 0
      ? '—'
      : Math.min(...effortVals) === Math.max(...effortVals)
      ? `${effortVals[0]} min/day`
      : `${Math.min(...effortVals)}–${Math.max(...effortVals)} min`;

  const dailyBuckets = new Map();
  for (const col of dayColumns) {
    dailyBuckets.set(col.iso, {
      date: col.iso,
      requiredStaff: 0,
      rawAssignedStaff: 0,
      fulfilledStaff: 0,
      shortfall: 0,
      brandsWithShortage: 0,
      hasUnknown: false,
    });
  }

  const podEmpSets = new Map();
  for (const emp of employees) {
    if (emp.active === false) continue;
    let s = podEmpSets.get(emp.podId);
    if (!s) {
      s = new Set();
      podEmpSets.set(emp.podId, s);
    }
    s.add(emp.id);
  }

  let totalRequired = 0;
  let totalFulfilled = 0;
  let totalAssigned = 0;
  let totalShortfall = 0;

  const shortages = [];
  const podIdsPresent = new Set();

  const brandRows = matchingBps.map((bp) => {
    const brand = brandsById.get(bp.brandId);
    const podId = brand?.podId || '';
    const pod = podsById?.get(podId) || null;
    if (podId) podIdsPresent.add(podId);
    const podEmps = podEmpSets.get(podId) || new Set();

    let requiredTotal = 0;
    let fulfilledTotal = 0;
    let assignedTotal = 0;
    let shortfallTotal = 0;
    let hasShortage = false;
    let hasUncovered = false;
    let hasUnknown = false;

    const cells = dayColumns.map((col) => {
      const rec = covMap.get(`${bp.id}::${col.iso}`);
      const bucket = dailyBuckets.get(col.iso);

      if (!rec) {
        hasUnknown = true;
        if (bucket) bucket.hasUnknown = true;
        return {
          date: col.iso,
          status: 'unknown',
          operating: false,
          required: 0,
          actual: 0,
          fulfilled: 0,
          shortfall: 0,
          overstaffed: false,
          coveragePct: null,
          assignedEmployeeIds: [],
          hasExternalSupport: false,
        };
      }

      const req = Number(rec.requiredStaff || 0);
      const actual = Number(rec.actualStaff || 0);
      const operating = Boolean(rec.operating) && req > 0;
      const ful = operating ? Math.min(actual, req) : 0;
      const short = operating ? Math.max(0, req - actual) : 0;
      const empIds = rec.assignedEmployeeIds || [];
      const hasExternal = operating && empIds.some((eid) => !podEmps.has(eid));

      if (operating) {
        requiredTotal += req;
        fulfilledTotal += ful;
        assignedTotal += actual;
        shortfallTotal += short;

        if (bucket) {
          bucket.requiredStaff += req;
          bucket.rawAssignedStaff += actual;
          bucket.fulfilledStaff += ful;
          bucket.shortfall += short;
          if (short > 0) bucket.brandsWithShortage += 1;
        }

        if (short > 0) {
          hasShortage = true;
          if (actual === 0) hasUncovered = true;
        }
      }

      const status = !operating
        ? 'closed'
        : short === 0
        ? 'covered'
        : actual === 0
        ? 'uncovered'
        : 'understaffed';

      return {
        date: col.iso,
        status,
        operating,
        required: req,
        actual,
        fulfilled: ful,
        shortfall: short,
        overstaffed: operating && actual > req,
        coveragePct: operating ? Math.round((ful / req) * 1000) / 10 : null,
        assignedEmployeeIds: empIds,
        hasExternalSupport: hasExternal,
      };
    });

    totalRequired += requiredTotal;
    totalFulfilled += fulfilledTotal;
    totalAssigned += assignedTotal;
    totalShortfall += shortfallTotal;

    const row = {
      bpId: bp.id,
      brandId: bp.brandId,
      brandCode: brand?.brandCode || bp.brandId,
      brandName: brand?.name || bp.brandId,
      podId,
      podName: pod?.name || podId || '—',
      processId: selectedProcess.id,
      processCode: selectedProcess.code,
      processName: selectedProcess.name,
      requiredTotal,
      fulfilledTotal,
      assignedTotal,
      shortfallTotal,
      hasShortage,
      hasUncovered,
      hasUnknown,
      coveragePct:
        requiredTotal > 0 ? Math.round((fulfilledTotal / requiredTotal) * 1000) / 10 : null,
      cells,
    };

    for (const cell of cells) {
      if (cell.operating && cell.shortfall > 0) {
        shortages.push({
          id: `${bp.id}::${cell.date}`,
          date: cell.date,
          bpId: bp.id,
          brandId: row.brandId,
          brandCode: row.brandCode,
          brandName: row.brandName,
          processCode: row.processCode,
          processName: row.processName,
          required: cell.required,
          actual: cell.actual,
          shortfall: cell.shortfall,
          row,
          cell,
        });
      }
    }

    return row;
  });

  shortages.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.brandCode.localeCompare(b.brandCode);
  });

  const dailyDemandSeries = dayColumns.map((col) => {
    const b = dailyBuckets.get(col.iso);
    const pct =
      b.requiredStaff > 0
        ? Math.round((b.fulfilledStaff / b.requiredStaff) * 1000) / 10
        : null;
    return {
      ...b,
      coveragePct: pct,
    };
  });

  // Deduplicated conflicts relevant to this process
  const seenCnf = new Set();
  const procConflicts = [];
  for (const c of conflicts) {
    const matchBp = (c.brandProcessIds || []).some((id) => matchingBpIds.has(id));
    if (matchBp && !seenCnf.has(c.id)) {
      seenCnf.add(c.id);
      procConflicts.push(c);
    }
  }

  const pods = Array.from(podIdsPresent)
    .map((pid) => podsById?.get(pid) || { id: pid, name: pid })
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));

  return {
    process: selectedProcess,
    brandRows,
    dailyDemandSeries,
    shortages,
    pods,
    activeBrandCount: new Set(matchingBps.map((bp) => bp.brandId)).size,
    operatingRuleSummary,
    minStaffSummary,
    effortSummary,
    totalRequired,
    totalFulfilled,
    totalAssigned,
    totalShortfall,
    coveragePct:
      totalRequired > 0 ? Math.round((totalFulfilled / totalRequired) * 1000) / 10 : null,
    blockingConflicts: procConflicts.filter((c) => c.blocking),
    warningConflicts: procConflicts.filter((c) => !c.blocking),
  };
}
