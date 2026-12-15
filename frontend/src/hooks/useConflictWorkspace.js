import { useCallback, useEffect, useState } from 'react';
import { conflictsApi } from '../services/conflicts.js';
import { rostersApi } from '../services/rosters.js';
import { useRosterWorkspace } from './useRosterWorkspace.js';

/**
 * Shared state hook for Conflict Resolution Center.
 * Reuses useRosterWorkspace so all five planner views and Conflict Center
 * operate on the exact same persisted roster revision.
 */
export function useConflictWorkspace(year, month, requestedRosterId, requestedConflictId) {
  const ws = useRosterWorkspace(year, month, requestedRosterId);
  const [recommendations, setRecommendations] = useState(null);
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState(null);

  const [preview, setPreview] = useState(null);
  const [previewSignature, setPreviewSignature] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);

  const [applying, setApplying] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  const loadRecommendations = useCallback(
    async (rosterId, conflictId, revision, signal) => {
      if (!rosterId || !conflictId) {
        setRecommendations(null);
        setRecError(null);
        return;
      }
      setRecLoading(true);
      setRecError(null);
      try {
        const res = await conflictsApi.getRecommendations(rosterId, conflictId, revision, signal);
        if (signal?.aborted) return;
        setRecommendations(res);
      } catch (err) {
        if (err?.name === 'AbortError' || signal?.aborted) return;
        setRecommendations(null);
        setRecError(err?.message || 'Failed to load resource recommendations.');
      } finally {
        if (!signal?.aborted) setRecLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!ws.activeRoster?.id || !requestedConflictId) {
      setRecommendations(null);
      setRecError(null);
      return;
    }
    const controller = new AbortController();
    loadRecommendations(ws.activeRoster.id, requestedConflictId, ws.activeRoster.revision, controller.signal);
    return () => controller.abort();
  }, [ws.activeRoster?.id, ws.activeRoster?.revision, requestedConflictId, loadRecommendations]);

  const invalidatePreview = useCallback(() => {
    setPreview(null);
    setPreviewSignature(null);
    setPreviewError(null);
  }, []);

  const runPreview = useCallback(
    async (payload, signature) => {
      if (!ws.activeRoster) return null;
      setPreviewLoading(true);
      setPreviewError(null);
      setActionError(null);
      setActionSuccess(null);
      try {
        const res = await rostersApi.previewEdits(ws.activeRoster.id, payload);
        setPreview(res);
        setPreviewSignature(signature);
        return res;
      } catch (err) {
        setPreview(null);
        setPreviewSignature(null);
        setPreviewError(err?.message || 'Preview failed.');
        if (err?.code === 'REVISION_CONFLICT') {
          await ws.refresh();
        }
        return null;
      } finally {
        setPreviewLoading(false);
      }
    },
    [ws]
  );

  const commitResolution = useCallback(
    async (payload) => {
      if (!ws.activeRoster) return null;
      setApplying(true);
      setActionError(null);
      setActionSuccess(null);
      try {
        const res = await rostersApi.applyEdits(ws.activeRoster.id, payload);
        setPreview(null);
        setPreviewSignature(null);
        await ws.refresh();
        setActionSuccess(`Resolution applied. Roster updated to revision r${res.roster.revision}.`);
        return res;
      } catch (err) {
        setActionError(err?.message || 'Failed to apply resolution.');
        if (err?.code === 'REVISION_CONFLICT') {
          setPreview(null);
          setPreviewSignature(null);
          await ws.refresh();
        }
        return null;
      } finally {
        setApplying(false);
      }
    },
    [ws]
  );

  const revalidate = useCallback(async () => {
    if (!ws.activeRoster) return null;
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await rostersApi.validate(ws.activeRoster.id, 'current');
      await ws.refresh();
      setActionSuccess(
        res.isValid
          ? 'Roster validated: 0 blocking conflicts.'
          : `Roster validated: ${res.blockingConflictCount} blocking conflict(s) remain.`
      );
      return res;
    } catch (err) {
      setActionError(err?.message || 'Validation failed.');
      return null;
    }
  }, [ws]);

  const publish = useCallback(async () => {
    if (!ws.activeRoster) return null;
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await rostersApi.publish(ws.activeRoster.id, ws.activeRoster.revision);
      await ws.refresh();
      setActionSuccess(`Roster published at revision r${res.revision}.`);
      return res;
    } catch (err) {
      setActionError(err?.message || 'Publish failed.');
      return null;
    }
  }, [ws]);

  return {
    ...ws,
    recommendations,
    recLoading,
    recError,
    retryRecommendations: () =>
      loadRecommendations(ws.activeRoster?.id, requestedConflictId, ws.activeRoster?.revision),
    preview,
    previewSignature,
    previewLoading,
    previewError,
    invalidatePreview,
    runPreview,
    applying,
    applyResolution: commitResolution,
    revalidate,
    publish,
    actionError,
    actionSuccess,
    clearMessages: () => {
      setActionError(null);
      setActionSuccess(null);
    },
  };
}
