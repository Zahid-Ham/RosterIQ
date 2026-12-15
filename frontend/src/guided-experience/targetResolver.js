/**
 * Resolve stable [data-tour="..."] elements cleanly using MutationObserver
 * rather than continuous DOM polling or arbitrary fixed delays.
 */
export function resolveTargetElement(target) {
  if (!target) return null;
  if (typeof target === 'function') {
    return target() || null;
  }
  const selector = target.startsWith('[') || target.startsWith('#') || target.startsWith('.')
    ? target
    : `[data-tour="${target}"]`;
  return document.querySelector(selector);
}

export function isElementRenderable(element) {
  if (!element || !element.isConnected) return false;
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
    return true;
  }
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 && rect.height <= 0 && element.getClientRects().length === 0) {
    return false;
  }
  // Treat off-screen collapsed sidebar elements as non-renderable so fallbackTarget can be used.
  if (rect.right <= 0 || rect.left >= window.innerWidth) {
    return false;
  }
  return true;
}

export function waitForTarget(
  target,
  { timeoutMs = 8000, signal, readinessCheck, fallbackTarget } = {}
) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const tryResolve = () => {
      if (readinessCheck && !readinessCheck()) return null;
      const el = resolveTargetElement(target);
      if (el && isElementRenderable(el)) return el;
      if (fallbackTarget) {
        const fb = resolveTargetElement(fallbackTarget);
        if (fb && isElementRenderable(fb)) return fb;
      }
      return null;
    };

    const immediate = tryResolve();
    if (immediate) {
      resolve(immediate);
      return;
    }

    let settled = false;
    let observer = null;
    let timerId = null;

    const cleanup = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    observer = new MutationObserver(() => {
      if (settled) return;
      const el = tryResolve();
      if (el) {
        settled = true;
        cleanup();
        resolve(el);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
    });

    timerId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      const el = tryResolve();
      if (el) {
        resolve(el);
      } else {
        resolve(null);
      }
    }, timeoutMs);
  });
}

export function scrollTargetIntoView(element, reducedMotion = false) {
  if (!element || typeof element.scrollIntoView !== 'function') return;
  try {
    element.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'center',
      inline: 'nearest',
    });
  } catch {
    element.scrollIntoView();
  }
}
