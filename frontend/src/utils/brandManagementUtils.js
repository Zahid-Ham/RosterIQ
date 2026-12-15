/**
 * Pure utilities for Brands & Processes Management metrics, filtering, sorting,
 * operating rule summaries, and distinct primary/backup resource counting.
 */

export function computeBrandDirectoryMetrics({
  brands = [],
  processes = [],
  brandProcesses = [],
  calendars = [],
}) {
  const nonArchivedBrands = brands.filter((b) => b.active !== false);
  const activeBpByBrand = new Set();
  for (const bp of brandProcesses) {
    if (bp.active !== false) activeBpByBrand.add(bp.brandId);
  }
  const brandsWithProcCount = nonArchivedBrands.filter((b) => activeBpByBrand.has(b.id)).length;
  const brandsWithProcessesPct =
    nonArchivedBrands.length > 0
      ? Math.round((brandsWithProcCount / nonArchivedBrands.length) * 100)
      : null;

  return {
    totalBrands: nonArchivedBrands.length,
    totalProcesses: processes.filter((p) => p.active !== false).length,
    totalBrandProcesses: brandProcesses.filter((bp) => bp.active !== false).length,
    totalCalendars: calendars.length,
    brandsWithProcessesPct,
  };
}

export function filterBrands(
  brands = [],
  { search = '', podId = '', status = 'active' } = {},
  podsById = {}
) {
  const q = search.trim().toLowerCase();
  return brands.filter((b) => {
    if (status === 'active' && b.active === false) return false;
    if (status === 'archived' && b.active !== false) return false;
    if (podId && b.podId !== podId) return false;
    if (q) {
      const podName = podsById[b.podId]?.name || '';
      const hay = [b.name, b.brandCode, b.industry, podName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function sortBrands(
  brands = [],
  sortKey = 'brandCode',
  sortDir = 'asc',
  podsById = {},
  activeProcCountByBrand = {}
) {
  const copy = [...brands];
  const mult = sortDir === 'desc' ? -1 : 1;
  copy.sort((a, b) => {
    if (sortKey === 'procCount') {
      return ((activeProcCountByBrand[a.id] || 0) - (activeProcCountByBrand[b.id] || 0)) * mult;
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

export function summarizeBrandOperatingRules(brand, brandBps = [], calendarsById = {}) {
  const activeBps = brandBps.filter((bp) => bp.active !== false);
  if (activeBps.length === 0) {
    const defaultCal = brand?.defaultCalendarId ? calendarsById[brand.defaultCalendarId] : null;
    return {
      calendarLabel: defaultCal?.name || 'Not configured',
      staffingLabel: '—',
      modeLabel: '—',
      effortLabel: '—',
    };
  }

  const calIds = new Set(
    activeBps.map((bp) => bp.calendarOverrideId || brand?.defaultCalendarId).filter(Boolean)
  );
  const calendarLabel =
    calIds.size === 0
      ? 'Not configured'
      : calIds.size === 1
      ? calendarsById[Array.from(calIds)[0]]?.name || 'Configured calendar'
      : 'Varies by process';

  const staffs = activeBps.map((bp) => Number(bp.minimumStaff || 0));
  const minS = Math.min(...staffs);
  const maxS = Math.max(...staffs);
  const hasOverrides = activeBps.some(
    (bp) =>
      Object.keys(bp.weekdayStaffOverrides || {}).length > 0 ||
      Object.keys(bp.dateStaffOverrides || {}).length > 0
  );
  const staffingLabel =
    minS === maxS
      ? `${minS} ${minS === 1 ? 'unit' : 'units'}${hasOverrides ? ' · Overrides' : ''}`
      : `${minS}–${maxS} units (process-specific)`;

  const modes = new Set(activeBps.map((bp) => bp.assignmentMode || 'flexible'));
  const modeLabel =
    modes.size > 1
      ? 'Mixed (Fixed / Flexible)'
      : modes.has('fixed')
      ? 'Fixed'
      : 'Flexible';

  const efforts = activeBps.map((bp) => Number(bp.effortMinutes || 0));
  const minE = Math.min(...efforts);
  const maxE = Math.max(...efforts);
  const effortLabel =
    minE === maxE ? `${minE} min per assignment` : `${minE}–${maxE} min per assignment`;

  return { calendarLabel, staffingLabel, modeLabel, effortLabel };
}

export function getDistinctBrandResourceCounts(brandAllocs = []) {
  const primary = new Set();
  const backup = new Set();
  for (const a of brandAllocs) {
    if (a.active === false) continue;
    if (a.allocationType === 'primary') primary.add(a.employeeId);
    else if (a.allocationType === 'backup') backup.add(a.employeeId);
  }
  return { primaryCount: primary.size, backupCount: backup.size };
}
