import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  getDemoSessionId,
  hasFirebaseAuthProvider,
  setDemoSessionId,
} from '../services/api.js';
import { demoApi } from '../services/resources.js';
import { CONTEXTUAL_TOUR_PREFIX, TOUR_IDS } from './constants.js';
import { scrollTargetIntoView, waitForTarget } from './targetResolver.js';
import { getContextualKeyForPath, getTourDefinition } from './tourDefinitions.js';
import { subscribeTourEvents } from './tourEvents.js';
import {
  loadTourState,
  resetTourProgress,
  saveTourState,
} from './tourPersistence.js';

const WelcomeDialog = lazy(() =>
  import('./components/WelcomeDialog.jsx').then((m) => ({ default: m.WelcomeDialog }))
);
const TourSelectionDialog = lazy(() =>
  import('./components/TourSelectionDialog.jsx').then((m) => ({
    default: m.TourSelectionDialog,
  }))
);
const CompletionDialog = lazy(() =>
  import('./components/CompletionDialog.jsx').then((m) => ({ default: m.CompletionDialog }))
);
const MissingTargetDialog = lazy(() =>
  import('./components/MissingTargetDialog.jsx').then((m) => ({
    default: m.MissingTargetDialog,
  }))
);
const TourProgressBar = lazy(() =>
  import('./components/TourProgressBar.jsx').then((m) => ({ default: m.TourProgressBar }))
);

const GuidedExperienceContext = createContext(null);

function prefersReducedMotion() {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  } catch {
    return false;
  }
}

export function GuidedExperienceProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const workspaceScope = getDemoSessionId();

  const [tourState, setTourState] = useState(() => loadTourState(workspaceScope));
  const [summary, setSummary] = useState(null);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [selectionOpen, setSelectionOpen] = useState(false);
  const [completionInfo, setCompletionInfo] = useState(null);
  const [missingTarget, setMissingTarget] = useState(null);

  const [activeTour, setActiveTour] = useState(null); // { id, title, steps, stepIndex, completedIds, skippedIds }
  const [isIsolatedDemo, setIsIsolatedDemo] = useState(false);

  const driverRef = useRef(null);
  const stepAbortRef = useRef(null);
  const stepActivatedAtRef = useRef(0);
  const originalSessionRef = useRef(null);
  const previousFocusRef = useRef(null);
  const activeTourRef = useRef(null);
  activeTourRef.current = activeTour;

  const destroyDriver = useCallback(() => {
    if (stepAbortRef.current) {
      stepAbortRef.current.abort();
      stepAbortRef.current = null;
    }
    if (driverRef.current) {
      try {
        driverRef.current.destroy();
      } catch {
        // Ignore cleanup errors
      }
      driverRef.current = null;
    }
  }, []);

  const restoreOriginalWorkspace = useCallback(() => {
    if (originalSessionRef.current) {
      setDemoSessionId(originalSessionRef.current);
      originalSessionRef.current = null;
      setIsIsolatedDemo(false);
    }
  }, []);

  const restoreFocus = useCallback(() => {
    const el = previousFocusRef.current;
    previousFocusRef.current = null;
    if (el && el.isConnected && typeof el.focus === 'function') {
      try {
        el.focus();
      } catch {
        // Ignore focus errors
      }
    }
  }, []);

  // Load workspace summary once for first-time welcome dialog eligibility.
  useEffect(() => {
    let active = true;
    const state = loadTourState(workspaceScope);
    setTourState(state);

    demoApi
      .getSummary()
      .then((res) => {
        if (!active || !res) return;
        setSummary(res);
        if (!state.welcomeDismissed && !activeTourRef.current) {
          setWelcomeOpen(true);
        }
      })
      .catch(() => {
        // Never show onboarding over unresolved initialization or backend errors.
      });

    return () => {
      active = false;
    };
  }, [workspaceScope]);

  // Clean up driver & listeners on unmount (StrictMode safe).
  useEffect(() => {
    return () => {
      destroyDriver();
      restoreOriginalWorkspace();
    };
  }, [destroyDriver, restoreOriginalWorkspace]);

  const finishTour = useCallback(
    (tourSnapshot, cancelled = false) => {
      destroyDriver();
      restoreOriginalWorkspace();
      setMissingTarget(null);
      setActiveTour(null);

      if (!tourSnapshot) {
        restoreFocus();
        return;
      }

      const isContextual = tourSnapshot.id.startsWith(CONTEXTUAL_TOUR_PREFIX);
      if (!cancelled) {
        const patch = isContextual
          ? {}
          : {
              currentTourId: null,
              resumeEligible: false,
              lastCompletedStepIndex: tourSnapshot.steps.length - 1,
              lastCompletedStepId: tourSnapshot.steps[tourSnapshot.steps.length - 1]?.id || null,
              completedStepIds: tourSnapshot.completedIds,
              skippedStepIds: tourSnapshot.skippedIds,
              ...(tourSnapshot.id === TOUR_IDS.QUICK ? { quickTourCompleted: true } : {}),
              ...(tourSnapshot.id === TOUR_IDS.INTERACTIVE
                ? { interactiveDemoCompleted: true }
                : {}),
            };
        setTourState(saveTourState(workspaceScope, { welcomeDismissed: true, ...patch }));
        if (!isContextual) {
          setCompletionInfo({
            tourId: tourSnapshot.id,
            tourTitle: tourSnapshot.title,
            completedStepIds: tourSnapshot.completedIds,
            skippedStepIds: tourSnapshot.skippedIds,
          });
        } else {
          restoreFocus();
        }
      } else {
        if (!isContextual) {
          const lastIdx = Math.max(-1, tourSnapshot.stepIndex - 1);
          setTourState(
            saveTourState(workspaceScope, {
              welcomeDismissed: true,
              currentTourId: tourSnapshot.id,
              lastCompletedStepIndex: lastIdx,
              lastCompletedStepId: lastIdx >= 0 ? tourSnapshot.steps[lastIdx]?.id || null : null,
              resumeEligible: tourSnapshot.stepIndex < tourSnapshot.steps.length,
              completedStepIds: tourSnapshot.completedIds,
              skippedStepIds: tourSnapshot.skippedIds,
            })
          );
        }
        restoreFocus();
      }
    },
    [destroyDriver, restoreFocus, restoreOriginalWorkspace, workspaceScope]
  );

  const runStep = useCallback(
    async (tourSnapshot) => {
      destroyDriver();
      setMissingTarget(null);

      const { steps, stepIndex } = tourSnapshot;
      if (stepIndex < 0 || stepIndex >= steps.length) {
        finishTour(tourSnapshot, false);
        return;
      }

      const rawStep = steps[stepIndex];
      const firebaseProtected = hasFirebaseAuthProvider();
      const step =
        rawStep.requiresIsolatedDemo && firebaseProtected
          ? {
              ...rawStep,
              stepType: 'informational',
              description: `${rawStep.description} (Read-only explanation in authenticated Firebase mode so your workspace data remains untouched.)`,
            }
          : rawStep;

      // Isolate disposable demo workspace for mutating Interactive Demo steps in development mode.
      if (step.requiresIsolatedDemo && !firebaseProtected && !originalSessionRef.current) {
        const currentSession = getDemoSessionId();
        if (currentSession !== 'guided_demo_sandbox') {
          originalSessionRef.current = currentSession;
          setDemoSessionId('guided_demo_sandbox');
          setIsIsolatedDemo(true);
          try {
            await demoApi.initialize('feasible_baseline', false);
          } catch {
            // Continue gracefully; MissingTargetDialog handles any missing elements.
          }
        }
      }

      const controller = new AbortController();
      stepAbortRef.current = controller;

      // Navigate if needed.
      if (step.route) {
        const [targetPath, targetSearch] = step.route.split('?');
        const currentFull = `${location.pathname}${location.search}`;
        const desiredFull = targetSearch ? `${targetPath}?${targetSearch}` : targetPath;
        if (currentFull !== desiredFull && (location.pathname !== targetPath || targetSearch)) {
          navigate(step.route);
        }
      }

      let el = null;
      try {
        el = await waitForTarget(step.target, {
          timeoutMs: 8000,
          signal: controller.signal,
          fallbackTarget: step.fallbackTarget,
        });
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }

      if (controller.signal.aborted) return;

      if (!el) {
        setMissingTarget({
          stepTitle: step.title,
          reason: `Could not locate target "${step.target}" on ${step.route || location.pathname}.`,
        });
        return;
      }

      const reduced = prefersReducedMotion();
      scrollTargetIntoView(el, reduced);

      // Dynamically load Driver.js + CSS only when a tour actually highlights a step.
      const [{ driver }] = await Promise.all([
        import('driver.js'),
        import('driver.js/dist/driver.css'),
        import('./guidedTour.css'),
      ]);

      if (controller.signal.aborted) return;

      const isActionStep = step.stepType === 'action';
      stepActivatedAtRef.current = Date.now();

      const advanceFromStep = (skipped = false) => {
        const curr = activeTourRef.current;
        if (!curr || curr.stepIndex !== stepIndex) return;
        const completedIds = skipped
          ? curr.completedIds
          : Array.from(new Set([...curr.completedIds, step.id]));
        const skippedIds = skipped
          ? Array.from(new Set([...curr.skippedIds, step.id]))
          : curr.skippedIds;
        const nextSnapshot = {
          ...curr,
          stepIndex: stepIndex + 1,
          completedIds,
          skippedIds,
        };
        if (!curr.id.startsWith(CONTEXTUAL_TOUR_PREFIX)) {
          setTourState(
            saveTourState(workspaceScope, {
              welcomeDismissed: true,
              currentTourId: curr.id,
              lastCompletedStepIndex: stepIndex,
              lastCompletedStepId: step.id,
              resumeEligible: stepIndex + 1 < curr.steps.length,
              completedStepIds: completedIds,
              skippedStepIds: skippedIds,
            })
          );
        }
        setActiveTour(nextSnapshot);
      };

      const goPrevStep = () => {
        const curr = activeTourRef.current;
        if (!curr || curr.stepIndex <= 0) return;
        setActiveTour({ ...curr, stepIndex: curr.stepIndex - 1 });
      };

      const driveSteps = steps.map((s, idx) =>
        idx === stepIndex
          ? {
              element: el,
              popover: {
                title: step.title,
                description: step.description,
                side: step.placement || 'bottom',
                align: 'start',
              },
            }
          : {
              element: el,
              popover: {
                title: s.title,
                description: s.description,
              },
            }
      );

      const d = driver({
        steps: driveSteps,
        animate: !reduced,
        smoothScroll: !reduced,
        allowClose: true,
        allowKeyboardControl: true,
        allowPageInteraction: isActionStep,
        disableActiveInteraction: !isActionStep,
        focus: isActionStep ? 'none' : 'popover',
        allowedElements: ['[aria-label="Guided tour progress"]'],
        overlayOpacity: 0.45,
        stagePadding: 6,
        stageRadius: 8,
        popoverClass: 'rosteriq-tour-popover',
        showProgress: true,
        progressText: `${stepIndex + 1} of ${steps.length}`,
        nextBtnText: isActionStep
          ? 'Waiting for action…'
          : stepIndex === steps.length - 1
            ? 'Finish'
            : 'Next',
        prevBtnText: 'Back',
        doneBtnText: 'Finish',
        showButtons: stepIndex > 0 ? ['previous', 'next', 'close'] : ['next', 'close'],
        disableButtons: isActionStep ? ['next'] : [],
        onNextClick: () => {
          if (!isActionStep) advanceFromStep(false);
        },
        onDoneClick: () => {
          if (!isActionStep) advanceFromStep(false);
        },
        onPrevClick: () => goPrevStep(),
        onCloseClick: () => finishTour(activeTourRef.current, true),
        onDestroyStarted: (_elem, _s, opts) => {
          if (opts?.reason === 'escape' || opts?.reason === 'overlay' || opts?.reason === 'close') {
            finishTour(activeTourRef.current, true);
          }
        },
        onPopoverRender: (popover) => {
          if (isActionStep && step.actionHint && popover.description) {
            const hint = document.createElement('div');
            hint.className = 'rosteriq-tour-action-hint';
            hint.textContent = step.actionHint;
            popover.description.appendChild(hint);
          }
          if ((isActionStep || step.allowSkipStep) && popover.footerButtons) {
            const skipBtn = document.createElement('button');
            skipBtn.type = 'button';
            skipBtn.className = 'rosteriq-tour-skip-step-btn';
            skipBtn.textContent = 'Skip step';
            skipBtn.addEventListener('click', () => advanceFromStep(true));
            popover.footerButtons.prepend(skipBtn);
          }
        },
      });

      driverRef.current = d;
      if (typeof d.drive === 'function') {
        d.drive(stepIndex);
      } else {
        d.highlight({
          element: el,
          popover: {
            title: step.title,
            description: step.description,
            side: step.placement || 'bottom',
            align: 'start',
          },
        });
      }
    },
    [destroyDriver, finishTour, location.pathname, location.search, navigate, workspaceScope]
  );

  // Trigger step execution whenever activeTour stepIndex changes.
  useEffect(() => {
    if (!activeTour) return;
    runStep(activeTour);
  }, [activeTour, runStep]);

  // Subscribe to real workflow events for action-based steps (with stale-event protection).
  useEffect(() => {
    if (!activeTour) return undefined;
    const step = activeTour.steps[activeTour.stepIndex];
    if (!step || step.stepType !== 'action' || !step.requiredEvent) return undefined;

    return subscribeTourEvents((event) => {
      if (event.type !== step.requiredEvent) return;
      if (event.timestamp < stepActivatedAtRef.current) return;
      const curr = activeTourRef.current;
      if (!curr || curr.stepIndex !== activeTour.stepIndex) return;
      const completedIds = Array.from(new Set([...curr.completedIds, step.id]));
      const nextSnapshot = {
        ...curr,
        stepIndex: curr.stepIndex + 1,
        completedIds,
      };
      if (!curr.id.startsWith(CONTEXTUAL_TOUR_PREFIX)) {
        setTourState(
          saveTourState(workspaceScope, {
            welcomeDismissed: true,
            currentTourId: curr.id,
            lastCompletedStepIndex: curr.stepIndex,
            lastCompletedStepId: step.id,
            resumeEligible: curr.stepIndex + 1 < curr.steps.length,
            completedStepIds: completedIds,
            skippedStepIds: curr.skippedIds,
          })
        );
      }
      setActiveTour(nextSnapshot);
    });
  }, [activeTour, workspaceScope]);

  const startTour = useCallback(
    (tourId, startIndex = 0) => {
      const def = getTourDefinition(tourId);
      if (!def) return;
      previousFocusRef.current = document.activeElement;
      setWelcomeOpen(false);
      setSelectionOpen(false);
      setCompletionInfo(null);
      setMissingTarget(null);
      setTourState(saveTourState(workspaceScope, { welcomeDismissed: true }));
      setActiveTour({
        id: def.id,
        title: def.title,
        steps: def.steps,
        stepIndex: Math.min(Math.max(0, startIndex), def.steps.length - 1),
        completedIds: [],
        skippedIds: [],
      });
    },
    [workspaceScope]
  );

  const startContextualTour = useCallback(
    (pageKey) => {
      const resolvedKey = pageKey || getContextualKeyForPath(location.pathname);
      if (!resolvedKey) return;
      startTour(`${CONTEXTUAL_TOUR_PREFIX}${resolvedKey}`, 0);
    },
    [location.pathname, startTour]
  );

  const dismissWelcome = useCallback(() => {
    setWelcomeOpen(false);
    setTourState(saveTourState(workspaceScope, { welcomeDismissed: true }));
  }, [workspaceScope]);

  const resumeTour = useCallback(() => {
    if (!tourState.resumeEligible || !tourState.currentTourId) return;
    const def = getTourDefinition(tourState.currentTourId);
    if (!def) {
      setTourState(resetTourProgress(workspaceScope));
      return;
    }
    const nextIdx = Math.min(
      Math.max(0, tourState.lastCompletedStepIndex + 1),
      def.steps.length - 1
    );
    startTour(def.id, nextIdx);
  }, [startTour, tourState, workspaceScope]);

  const restartActiveOrSavedTour = useCallback(() => {
    const targetId = tourState.currentTourId || TOUR_IDS.INTERACTIVE;
    setTourState(resetTourProgress(workspaceScope));
    startTour(targetId, 0);
  }, [startTour, tourState.currentTourId, workspaceScope]);

  const resumeDef = tourState.currentTourId ? getTourDefinition(tourState.currentTourId) : null;
  const canResume = Boolean(tourState.resumeEligible && resumeDef);

  const value = useMemo(
    () => ({
      tourState,
      activeTour,
      openSelectionDialog: () => setSelectionOpen(true),
      startTour,
      startContextualTour,
      dismissWelcome,
      exitTour: () => finishTour(activeTourRef.current, true),
    }),
    [activeTour, dismissWelcome, finishTour, startContextualTour, startTour, tourState]
  );

  const currentStep = activeTour ? activeTour.steps[activeTour.stepIndex] : null;

  return (
    <GuidedExperienceContext.Provider value={value}>
      {children}

      <Suspense fallback={null}>
        {welcomeOpen && (
          <WelcomeDialog
            open={welcomeOpen}
            summary={summary}
            onStartInteractive={() => startTour(TOUR_IDS.INTERACTIVE, 0)}
            onStartQuick={() => startTour(TOUR_IDS.QUICK, 0)}
            onSkip={dismissWelcome}
          />
        )}

        {selectionOpen && (
          <TourSelectionDialog
            open={selectionOpen}
            canResume={canResume}
            resumeTitle={resumeDef?.title}
            resumeStepNumber={(tourState.lastCompletedStepIndex ?? -1) + 2}
            resumeTotalSteps={resumeDef?.steps.length ?? 0}
            onClose={() => setSelectionOpen(false)}
            onStartQuick={() => startTour(TOUR_IDS.QUICK, 0)}
            onStartInteractive={() => startTour(TOUR_IDS.INTERACTIVE, 0)}
            onResume={resumeTour}
            onRestart={restartActiveOrSavedTour}
            onExploreIndependently={() => {
              setSelectionOpen(false);
              dismissWelcome();
            }}
          />
        )}

        {missingTarget && activeTour && (
          <MissingTargetDialog
            open={Boolean(missingTarget)}
            stepTitle={missingTarget.stepTitle}
            reason={missingTarget.reason}
            onRetry={() => setActiveTour((prev) => (prev ? { ...prev } : null))}
            onSkip={() =>
              setActiveTour((prev) =>
                prev
                  ? {
                      ...prev,
                      stepIndex: prev.stepIndex + 1,
                      skippedIds: Array.from(
                        new Set([...prev.skippedIds, prev.steps[prev.stepIndex]?.id].filter(Boolean))
                      ),
                    }
                  : null
              )
            }
            onEndTour={() => finishTour(activeTourRef.current, true)}
          />
        )}

        {activeTour && !missingTarget && (
          <TourProgressBar
            tourTitle={activeTour.title}
            section={currentStep?.section}
            stepIndex={activeTour.stepIndex}
            totalSteps={activeTour.steps.length}
            isIsolatedDemo={isIsolatedDemo}
            onExit={() => finishTour(activeTourRef.current, true)}
          />
        )}

        {completionInfo && (
          <CompletionDialog
            open={Boolean(completionInfo)}
            tourTitle={completionInfo.tourTitle}
            completedStepIds={completionInfo.completedStepIds}
            skippedStepIds={completionInfo.skippedStepIds}
            onReturnOverview={() => {
              setCompletionInfo(null);
              navigate('/app');
            }}
            onContinueExploring={() => setCompletionInfo(null)}
            onRestart={() => {
              const id = completionInfo.tourId;
              setCompletionInfo(null);
              startTour(id, 0);
            }}
          />
        )}
      </Suspense>
    </GuidedExperienceContext.Provider>
  );
}

export function useGuidedExperience() {
  const ctx = useContext(GuidedExperienceContext);
  if (!ctx) {
    return {
      tourState: null,
      activeTour: null,
      openSelectionDialog: () => {},
      startTour: () => {},
      startContextualTour: () => {},
      dismissWelcome: () => {},
      exitTour: () => {},
    };
  }
  return ctx;
}
