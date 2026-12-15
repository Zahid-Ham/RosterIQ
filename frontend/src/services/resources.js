import { apiRequest } from './api.js';
import { fetchAllPages } from './pagination.js';

const RESOURCE_MAX_PAGE_SIZE = 200;

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

function makeCrud(basePath) {
  const list = (params, signal) => apiRequest(`${basePath}${buildQuery(params)}`, { signal });
  return {
    list,
    listAll: (params = {}, signal) =>
      fetchAllPages(list, {
        params,
        signal,
        pageSize: params?.pageSize ?? RESOURCE_MAX_PAGE_SIZE,
        maxPageSize: RESOURCE_MAX_PAGE_SIZE,
      }),
    get: (id, signal) => apiRequest(`${basePath}/${encodeURIComponent(id)}`, { signal }),
    create: (data) =>
      apiRequest(basePath, { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) =>
      apiRequest(`${basePath}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    remove: (id) =>
      apiRequest(`${basePath}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  };
}

export const podsApi = makeCrud('/pods');
export const employeesApi = makeCrud('/employees');
export const brandsApi = makeCrud('/brands');
export const processesApi = makeCrud('/processes');
export const brandProcessesApi = makeCrud('/brand-processes');
export const allocationsApi = makeCrud('/allocations');
export const calendarsApi = makeCrud('/calendars');
export const holidaysApi = makeCrud('/holidays');
export const absencesApi = makeCrud('/absences');

export const auditEventsApi = {
  list: (params, signal) => apiRequest(`/audit-events${buildQuery(params)}`, { signal }),
  listAll: (params = {}, signal) =>
    fetchAllPages(
      (pageParams, sig) => apiRequest(`/audit-events${buildQuery(pageParams)}`, { signal: sig }),
      {
        params,
        signal,
        pageSize: params?.pageSize ?? RESOURCE_MAX_PAGE_SIZE,
        maxPageSize: RESOURCE_MAX_PAGE_SIZE,
      }
    ),
};

export const demoApi = {
  getWorkspace: (signal) => apiRequest('/workspace', { signal }),
  listScenarios: (signal) => apiRequest('/demo/scenarios', { signal }),
  getSummary: (signal) => apiRequest('/demo/summary', { signal }),
  initialize: (scenario = 'feasible_baseline', forceReset = false) =>
    apiRequest('/demo/initialize', {
      method: 'POST',
      body: JSON.stringify({ scenario, forceReset }),
    }),
  reset: (scenario = 'feasible_baseline') =>
    apiRequest('/demo/reset', {
      method: 'POST',
      body: JSON.stringify({ scenario }),
    }),
};
