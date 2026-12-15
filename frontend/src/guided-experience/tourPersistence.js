import { TOUR_VERSION } from './constants.js';

const STORAGE_PREFIX = 'rosteriq-guided-experience';

function getStorageKey(workspaceScope = 'default') {
  const safeScope = String(workspaceScope || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${STORAGE_PREFIX}:${safeScope}`;
}

export function createDefaultTourState() {
  return {
    tourVersion: TOUR_VERSION,
    welcomeDismissed: false,
    quickTourCompleted: false,
    interactiveDemoCompleted: false,
    currentTourId: null,
    lastCompletedStepIndex: -1,
    lastCompletedStepId: null,
    resumeEligible: false,
    completedStepIds: [],
    skippedStepIds: [],
    updatedAt: null,
  };
}

export function loadTourState(workspaceScope = 'default') {
  const fallback = createDefaultTourState();
  try {
    const raw = window.localStorage.getItem(getStorageKey(workspaceScope));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    if (parsed.tourVersion !== TOUR_VERSION) {
      return {
        ...fallback,
        welcomeDismissed: Boolean(parsed.welcomeDismissed),
        quickTourCompleted: Boolean(parsed.quickTourCompleted),
        interactiveDemoCompleted: Boolean(parsed.interactiveDemoCompleted),
      };
    }
    return {
      ...fallback,
      welcomeDismissed: Boolean(parsed.welcomeDismissed),
      quickTourCompleted: Boolean(parsed.quickTourCompleted),
      interactiveDemoCompleted: Boolean(parsed.interactiveDemoCompleted),
      currentTourId: typeof parsed.currentTourId === 'string' ? parsed.currentTourId : null,
      lastCompletedStepIndex:
        Number.isInteger(parsed.lastCompletedStepIndex) ? parsed.lastCompletedStepIndex : -1,
      lastCompletedStepId:
        typeof parsed.lastCompletedStepId === 'string' ? parsed.lastCompletedStepId : null,
      resumeEligible: Boolean(parsed.resumeEligible),
      completedStepIds: Array.isArray(parsed.completedStepIds) ? parsed.completedStepIds : [],
      skippedStepIds: Array.isArray(parsed.skippedStepIds) ? parsed.skippedStepIds : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return fallback;
  }
}

export function saveTourState(workspaceScope = 'default', patch = {}) {
  const current = loadTourState(workspaceScope);
  const next = {
    ...current,
    ...patch,
    tourVersion: TOUR_VERSION,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(getStorageKey(workspaceScope), JSON.stringify(next));
  } catch {
    // Graceful no-op when storage is unavailable or quota-exceeded.
  }
  return next;
}

export function resetTourProgress(workspaceScope = 'default') {
  return saveTourState(workspaceScope, {
    currentTourId: null,
    lastCompletedStepIndex: -1,
    lastCompletedStepId: null,
    resumeEligible: false,
    completedStepIds: [],
    skippedStepIds: [],
  });
}
