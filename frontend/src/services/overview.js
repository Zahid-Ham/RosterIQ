import { apiRequest } from './api.js';

export const overviewApi = {
  get: ({ year, month, rosterId } = {}, signal) => {
    const qs = new URLSearchParams();
    if (year) qs.set('year', String(year));
    if (month) qs.set('month', String(month));
    if (rosterId) qs.set('rosterId', rosterId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/overview${suffix}`, { signal });
  },
};
