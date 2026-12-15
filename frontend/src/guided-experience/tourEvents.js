const listeners = new Set();

/**
 * Emit a real application workflow completion event for action-based tour steps.
 * Includes a monotonic timestamp so earlier stale events cannot complete later steps.
 */
export function emitTourEvent(type, payload = {}) {
  const event = {
    type,
    payload,
    timestamp: Date.now(),
  };
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // Never let tour listeners disrupt normal application workflows.
    }
  });
}

export function subscribeTourEvents(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
