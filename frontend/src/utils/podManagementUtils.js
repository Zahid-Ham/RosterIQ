/**
 * Pure utilities for Pods & Resource Allocations Management metrics, filtering,
 * sorting, cross-pod inbound/outbound classification, and configuration health.
 */

import { getAllocationStatus } from './employeeManagementUtils.js';

export function isAllocationEffective(alc, referenceDate = '2026-12-01') {
  return getAllocationStatus(alc, referenceDate) === 'effective';
}

export function isCrossPodAllocation(alc, employeesById = {}, brandProcessesById = {}, brandsById = {}) {
  const emp = employeesById[alc.employeeId];
  const bp = brandProcessesById[alc.brandProcessId];
  const brand = bp ? brandsById[bp.brandId] : null;
  if (!emp?.podId || !brand?.podId) return false;
  return emp.podId !== brand.podId;
}

export function computePodDirectoryMetrics({
  pods = [],
  employees = [],
  brands = [],
  brandProcesses = [],
  allocations = [],
  referenceDate = '2026-12-01',
}) {
  const employeesById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const brandsById = Object.fromEntries(brands.map((b) => [b.id, b]));
  const bpById = Object.fromEntries(brandProcesses.map((bp) => [bp.id, bp]));

  const nonArchivedPods = pods.filter((p) => p.active !== false);
  const allocatedEmpIds = new Set();
  let primaryAllocations = 0;
  let backupAllocations = 0;
  let crossPodAllocations = 0;

  for (const alc of allocations) {
    if (!isAllocationEffective(alc, referenceDate)) continue;
    const emp = employeesById[alc.employeeId];
    if (emp && emp.active !== false) allocatedEmpIds.add(alc.employeeId);
    if (alc.allocationType === 'primary') primaryAllocations += 1;
    else if (alc.allocationType === 'backup') backupAllocations += 1;
    if (isCrossPodAllocation(alc, employeesById, bpById, brandsById)) {
      crossPodAllocations += 1;
    }
  }

  return {
    totalPods: nonArchivedPods.length,
    allocatedEmployees: allocatedEmpIds.size,
    primaryAllocations,
    backupAllocations,
    crossPodAllocations,
  };
}

export function filterPods(pods = [], { search = '', status = 'all' } = {}, employeesById = {}) {
  const q = search.trim().toLowerCase();
  return pods.filter((p) => {
    if (status === 'active' && p.active === false) return false;
    if (status === 'inactive' && p.active !== false) return false;
    if (q) {
      const lead = p.leadEmployeeId ? employeesById[p.leadEmployeeId] : null;
      const hay = [p.name, p.id, p.description, lead?.fullName, lead?.employeeCode]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function computePodWorkspaceData(
  pod,
  { employees = [], brands = [], brandProcesses = [], allocations = [], referenceDate = '2026-12-01' }
) {
  if (!pod) return null;
  const employeesById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const brandsById = Object.fromEntries(brands.map((b) => [b.id, b]));
  const bpById = Object.fromEntries(brandProcesses.map((bp) => [bp.id, bp]));

  const members = employees.filter((e) => e.podId === pod.id);
  const memberIds = new Set(members.map((m) => m.id));
  const ownedBrands = brands.filter((b) => b.podId === pod.id);
  const ownedBrandIds = new Set(ownedBrands.map((b) => b.id));
  const ownedActiveBps = brandProcesses.filter(
    (bp) => bp.active !== false && ownedBrandIds.has(bp.brandId)
  );

  const inbound = [];
  const outbound = [];
  const internal = [];
  const unionMap = new Map();

  for (const alc of allocations) {
    if (alc.active === false) continue;
    const bp = bpById[alc.brandProcessId];
    const brand = bp ? brandsById[bp.brandId] : null;
    const emp = employeesById[alc.employeeId];
    const empInPod = memberIds.has(alc.employeeId);
    const brandInPod = brand && ownedBrandIds.has(brand.id);

    if (!empInPod && !brandInPod) continue;
    unionMap.set(alc.id, alc);

    if (empInPod && brandInPod) internal.push(alc);
    else if (!empInPod && brandInPod && emp) inbound.push(alc);
    else if (empInPod && !brandInPod && brand) outbound.push(alc);
  }

  const allRelated = Array.from(unionMap.values());
  const effectiveUnion = allRelated.filter((a) => isAllocationEffective(a, referenceDate));
  const primaryCount = effectiveUnion.filter((a) => a.allocationType === 'primary').length;
  const backupCount = effectiveUnion.filter((a) => a.allocationType === 'backup').length;
  const effectiveInbound = inbound.filter((a) => isAllocationEffective(a, referenceDate));
  const effectiveOutbound = outbound.filter((a) => isAllocationEffective(a, referenceDate));

  const distinctProcessIds = new Set(
    effectiveUnion
      .map((a) => bpById[a.brandProcessId]?.processId)
      .filter(Boolean)
  );

  const bpWithPrimary = new Set(
    effectiveUnion
      .filter((a) => a.allocationType === 'primary')
      .map((a) => a.brandProcessId)
  );
  const missingPrimaryCount = ownedActiveBps.filter((bp) => !bpWithPrimary.has(bp.id)).length;

  return {
    members,
    activeMemberCount: members.filter((m) => m.active !== false).length,
    ownedBrands,
    ownedActiveBps,
    inbound,
    outbound,
    internal,
    allRelated,
    primaryCount,
    backupCount,
    inboundCount: effectiveInbound.length,
    outboundCount: effectiveOutbound.length,
    distinctProcessCount: distinctProcessIds.size,
    missingPrimaryCount,
  };
}

export function filterAllocations(
  allocations = [],
  { search = '', employeeId = '', brandId = '', processId = '', role = '', status = 'effective', crossPod = 'all' } = {},
  lookups = {},
  referenceDate = '2026-12-01'
) {
  const { employeesById = {}, brandProcessesById = {}, brandsById = {}, processesById = {} } = lookups;
  const q = search.trim().toLowerCase();

  return allocations.filter((alc) => {
    const st = getAllocationStatus(alc, referenceDate);
    if (status === 'effective' && st !== 'effective') return false;
    if (status === 'upcoming' && st !== 'upcoming') return false;
    if (status === 'expired' && st !== 'expired') return false;
    if (status === 'inactive' && st !== 'inactive') return false;
    if (employeeId && alc.employeeId !== employeeId) return false;
    if (role && alc.allocationType !== role) return false;

    const bp = brandProcessesById[alc.brandProcessId];
    if (brandId && bp?.brandId !== brandId) return false;
    if (processId && bp?.processId !== processId) return false;

    const isCross = isCrossPodAllocation(alc, employeesById, brandProcessesById, brandsById);
    if (crossPod === 'cross_pod' && !isCross) return false;
    if (crossPod === 'internal' && isCross) return false;

    if (q) {
      const emp = employeesById[alc.employeeId];
      const brand = bp ? brandsById[bp.brandId] : null;
      const proc = bp ? processesById[bp.processId] : null;
      const hay = [
        emp?.fullName,
        emp?.employeeCode,
        brand?.name,
        brand?.brandCode,
        proc?.name,
        proc?.code,
        alc.allocationType,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}
