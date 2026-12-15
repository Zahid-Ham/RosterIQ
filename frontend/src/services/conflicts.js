import { apiRequest } from './api.js';

export const conflictsApi = {
  getRecommendations: (rosterId, conflictId, revision, signal) => {
    const qs = revision ? `?revision=${encodeURIComponent(revision)}` : '';
    return apiRequest(
      `/rosters/${encodeURIComponent(rosterId)}/conflicts/${encodeURIComponent(conflictId)}/recommendations${qs}`,
      { signal }
    );
  },
};
