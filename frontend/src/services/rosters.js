import { apiRequest } from './api.js';
import { fetchAllPages } from './pagination.js';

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

export const rostersApi = {
  generate: (payload) =>
    apiRequest('/rosters/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  list: (params, signal) => apiRequest(`/rosters${buildQuery(params)}`, { signal }),
  listAll: (params = {}, signal) =>
    fetchAllPages(
      (pageParams, sig) => apiRequest(`/rosters${buildQuery(pageParams)}`, { signal: sig }),
      { params, signal, pageSize: params?.pageSize ?? 100, maxPageSize: 100 }
    ),
  get: (id, signal) => apiRequest(`/rosters/${encodeURIComponent(id)}`, { signal }),
  getDays: (id, params, signal) =>
    apiRequest(`/rosters/${encodeURIComponent(id)}/days${buildQuery(params)}`, { signal }),
  getAllDays: (id, params = {}, signal) =>
    fetchAllPages(
      (pageParams, sig) =>
        apiRequest(`/rosters/${encodeURIComponent(id)}/days${buildQuery(pageParams)}`, {
          signal: sig,
        }),
      { params, signal, pageSize: params?.pageSize ?? 1500, maxPageSize: 1500 }
    ),
  getCoverage: (id, params, signal) =>
    apiRequest(`/rosters/${encodeURIComponent(id)}/coverage${buildQuery(params)}`, { signal }),
  getAllCoverage: (id, params = {}, signal) =>
    fetchAllPages(
      (pageParams, sig) =>
        apiRequest(`/rosters/${encodeURIComponent(id)}/coverage${buildQuery(pageParams)}`, {
          signal: sig,
        }),
      { params, signal, pageSize: params?.pageSize ?? 2000, maxPageSize: 2000 }
    ),
  getConflicts: (id, params, signal) =>
    apiRequest(`/rosters/${encodeURIComponent(id)}/conflicts${buildQuery(params)}`, { signal }),
  getAllConflicts: (id, params = {}, signal) =>
    fetchAllPages(
      (pageParams, sig) =>
        apiRequest(`/rosters/${encodeURIComponent(id)}/conflicts${buildQuery(pageParams)}`, {
          signal: sig,
        }),
      { params, signal, pageSize: params?.pageSize ?? 2000, maxPageSize: 2000 }
    ),
  validate: (id, basis = 'current') =>
    apiRequest(`/rosters/${encodeURIComponent(id)}/validate`, {
      method: 'POST',
      body: JSON.stringify({ basis }),
    }),
  publish: (id, expectedRevision) =>
    apiRequest(`/rosters/${encodeURIComponent(id)}/publish`, {
      method: 'POST',
      body: JSON.stringify({ expectedRevision }),
    }),
  listRevisions: (id, signal) =>
    apiRequest(`/rosters/${encodeURIComponent(id)}/revisions`, { signal }),
  archive: (id) =>
    apiRequest(`/rosters/${encodeURIComponent(id)}/archive`, { method: 'POST' }),
  previewEdits: (id, payload) =>
    apiRequest(`/rosters/${encodeURIComponent(id)}/edits/preview`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  applyEdits: (id, payload) =>
    apiRequest(`/rosters/${encodeURIComponent(id)}/days`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
