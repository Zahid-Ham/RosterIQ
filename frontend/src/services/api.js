import { getApiBaseUrl } from '../utils/env.js';

// ---------------------------------------------------------
// Standardized API errors
// ---------------------------------------------------------

export class ApiError extends Error {
  constructor(
    message,
    {
      status = 0,
      code = 'NETWORK_ERROR',
      details = null,
      validationErrors = [],
    } = {}
  ) {
    super(message);

    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.validationErrors = validationErrors;
  }
}

function extractValidationErrors(details) {
  const raw = details?.errors;

  if (!Array.isArray(raw)) return [];

  return raw
    .map((err) => {
      const loc = Array.isArray(err?.loc)
        ? err.loc.join('.')
        : String(err?.loc || 'request');

      const msg =
        typeof err?.msg === 'string'
          ? err.msg
          : 'Invalid value';

      return {
        field: loc,
        message: msg,
        type: err?.type || 'validation_error',
      };
    })
    .slice(0, 5);
}

function formatApiErrorMessage(
  status,
  payload,
  validationErrors
) {
  const baseMessage =
    typeof payload?.message === 'string'
      ? payload.message.trim()
      : '';

  if (status === 422 && validationErrors.length > 0) {
    const summary = validationErrors
      .slice(0, 2)
      .map((e) => `${e.field}: ${e.message}`)
      .join('; ');

    const base =
      baseMessage || 'Request validation failed.';

    return `${base} (${summary})`;
  }

  if (baseMessage) return baseMessage;

  switch (status) {
    case 400:
      return 'Invalid request parameters or payload.';

    case 401:
      return 'Authentication required or workspace session expired.';

    case 403:
      return 'Access denied for the requested workspace.';

    case 404:
      return 'Requested resource was not found.';

    case 405:
      return 'The requested operation is not supported.';

    case 409:
      return 'Conflict with current resource or roster state.';

    case 422:
      return 'Request validation failed.';

    case 429:
      return 'The service request limit has been reached. Please try again later.';

    case 502:
      return 'The backend service is temporarily unreachable.';

    case 503:
      return 'The backend service is temporarily unavailable. Please try again later.';

    case 504:
      return 'The operation timed out. Refresh the current data before retrying.';

    default:
      if (status >= 500) {
        return 'A server error occurred while processing the request.';
      }

      return `Request failed with status ${status}.`;
  }
}

// ---------------------------------------------------------
// Authentication and workspace session
// ---------------------------------------------------------

let authTokenProvider = null;

const DEMO_SESSION_KEY = 'rosteriq-demo-session';

// Stores only currently executing GET requests.
// Completed responses are not permanently cached.
const inFlightRequests = new Map();

const MAX_IN_FLIGHT_REQUESTS = 100;

let requestGeneration = 0;

function invalidateRequestSharing() {
  requestGeneration += 1;
  inFlightRequests.clear();
}

export function setAuthTokenProvider(provider) {
  authTokenProvider = provider;
  invalidateRequestSharing();
}

export function hasFirebaseAuthProvider() {
  return Boolean(authTokenProvider);
}

export function getDemoSessionId() {
  try {
    let existing = window.localStorage.getItem(
      DEMO_SESSION_KEY
    );

    if (!existing) {
      existing = 'default';

      window.localStorage.setItem(
        DEMO_SESSION_KEY,
        existing
      );
    }

    return existing;
  } catch {
    return 'default';
  }
}

export function setDemoSessionId(sessionId) {
  const safe =
    String(sessionId || 'default')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 64) || 'default';

  try {
    window.localStorage.setItem(
      DEMO_SESSION_KEY,
      safe
    );
  } catch {
    // Ignore storage errors.
  }

  invalidateRequestSharing();

  return safe;
}

// ---------------------------------------------------------
// Request cancellation
// ---------------------------------------------------------

function createAbortError() {
  const error = new Error('The request was aborted.');

  error.name = 'AbortError';

  return error;
}

function throwIfAborted(signal) {
  if (signal?.aborted) {
    throw createAbortError();
  }
}

// Each subscriber can cancel independently without
// cancelling a request shared by other subscribers.
function subscribeToRequest(entry, signal) {
  throwIfAborted(signal);

  entry.subscribers += 1;

  return new Promise((resolve, reject) => {
    let finished = false;

    const cleanup = () => {
      if (finished) return false;

      finished = true;

      signal?.removeEventListener('abort', onAbort);

      entry.subscribers -= 1;

      return true;
    };

    const onAbort = () => {
      if (!cleanup()) return;

      reject(createAbortError());

      // Abort the underlying request only when nobody
      // is waiting for its result anymore.
      if (
        entry.subscribers === 0 &&
        !entry.settled
      ) {
        if (
          inFlightRequests.get(entry.key) === entry
        ) {
          inFlightRequests.delete(entry.key);
        }

        entry.controller.abort();
      }
    };

    signal?.addEventListener(
      'abort',
      onAbort,
      { once: true }
    );

    entry.promise.then(
      (payload) => {
        if (!cleanup()) return;

        resolve(payload);
      },
      (error) => {
        if (!cleanup()) return;

        reject(error);
      }
    );

    if (signal?.aborted) {
      onAbort();
    }
  });
}

// ---------------------------------------------------------
// Request identity and deduplication
// ---------------------------------------------------------

function buildRequestKey(url, headers, options) {
  const normalizedHeaders = Array.from(
    headers.entries()
  ).sort(([a], [b]) => a.localeCompare(b));

  return JSON.stringify({
    generation: requestGeneration,
    url,
    headers: normalizedHeaders,
    credentials: options.credentials || 'same-origin',
    mode: options.mode || 'cors',
    cache: options.cache || 'default',
    redirect: options.redirect || 'follow',
    referrer: options.referrer || '',
    referrerPolicy: options.referrerPolicy || '',
    integrity: options.integrity || '',
  });
}

function canDeduplicate(method, options) {
  if (method !== 'GET') return false;

  if (options.body != null) return false;

  if (options.dedupe === false) return false;

  if (options.keepalive) return false;

  // Share only requests using known compatible options.
  const supportedOptions = new Set([
    'method',
    'headers',
    'signal',
    'body',
    'credentials',
    'mode',
    'cache',
    'redirect',
    'referrer',
    'referrerPolicy',
    'integrity',
    'dedupe',
  ]);

  return Object.keys(options).every(
    (key) => supportedOptions.has(key)
  );
}

// ---------------------------------------------------------
// Execute HTTP request
// ---------------------------------------------------------

async function executeRequest(url, options) {
  let response;

  try {
    response = await fetch(url, options);
  } catch (error) {
    // Preserve cancellation instead of reporting
    // intentional cancellation as a network failure.
    if (
      error?.name === 'AbortError' ||
      options.signal?.aborted
    ) {
      throw createAbortError();
    }

    throw new ApiError(
      error?.message ||
      'Unable to reach the RosterIQ API server.',
      {
        status: 0,
        code: 'NETWORK_ERROR',
      }
    );
  }

  const contentType =
    response.headers.get('content-type') || '';

  const isJson = contentType.includes(
    'application/json'
  );

  let payload = null;

  if (isJson) {
    try {
      payload = await response.json();
    } catch (error) {
      if (
        error?.name === 'AbortError' ||
        options.signal?.aborted
      ) {
        throw createAbortError();
      }

      payload = null;
    }
  }

  throwIfAborted(options.signal);

  if (!response.ok) {
    const validationErrors =
      extractValidationErrors(payload?.details);

    throw new ApiError(
      formatApiErrorMessage(
        response.status,
        payload,
        validationErrors
      ),
      {
        status: response.status,
        code: payload?.code || 'HTTP_ERROR',
        details: payload?.details || null,
        validationErrors,
      }
    );
  }

  return payload;
}

// ---------------------------------------------------------
// Centralized RosterIQ HTTP client
// ---------------------------------------------------------

export async function apiRequest(path, options = {}) {
  const baseUrl = getApiBaseUrl();

  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`
    }`;

  const method = String(
    options.method || 'GET'
  ).toUpperCase();

  const signal = options.signal;

  throwIfAborted(signal);

  const token = authTokenProvider
    ? await Promise.resolve()
      .then(() => authTokenProvider())
      .catch(() => null)
    : null;

  throwIfAborted(signal);

  const headers = new Headers({
    Accept: 'application/json',
    'X-Demo-Session': getDemoSessionId(),

    ...(token
      ? { Authorization: `Bearer ${token}` }
      : {}),

    ...(options.body
      ? { 'Content-Type': 'application/json' }
      : {}),
  });

  // Preserve caller-provided headers.
  if (options.headers) {
    const customHeaders = new Headers(
      options.headers
    );

    customHeaders.forEach((value, key) => {
      headers.set(key, value);
    });
  }

  // Remove internal client-only options before fetch.
  const fetchOptions = { ...options };

  delete fetchOptions.dedupe;

  fetchOptions.method = method;
  fetchOptions.headers = headers;

  // -------------------------------------------------------
  // Mutations must always execute independently.
  // -------------------------------------------------------

  if (method !== 'GET' && method !== 'HEAD') {
    invalidateRequestSharing();

    try {
      return await executeRequest(
        url,
        fetchOptions
      );
    } finally {
      // Prevent subsequent GET requests from joining
      // requests that started before mutation completion.
      invalidateRequestSharing();
    }
  }

  // -------------------------------------------------------
  // Non-shareable requests
  // -------------------------------------------------------

  if (!canDeduplicate(method, options)) {
    return executeRequest(
      url,
      fetchOptions
    );
  }

  const key = buildRequestKey(
    url,
    headers,
    options
  );

  // -------------------------------------------------------
  // Reuse an identical in-flight GET request.
  // -------------------------------------------------------

  const existing = inFlightRequests.get(key);

  if (
    existing &&
    !existing.settled &&
    !existing.controller.signal.aborted
  ) {
    return subscribeToRequest(
      existing,
      signal
    );
  }

  // Avoid unbounded memory growth.
  if (
    inFlightRequests.size >=
    MAX_IN_FLIGHT_REQUESTS
  ) {
    return executeRequest(
      url,
      fetchOptions
    );
  }

  // -------------------------------------------------------
  // Create a new shareable request.
  // -------------------------------------------------------

  const controller = new AbortController();

  const entry = {
    key,
    controller,
    subscribers: 0,
    settled: false,
    promise: null,
  };

  entry.promise = executeRequest(
    url,
    {
      ...fetchOptions,
      signal: controller.signal,
    }
  ).finally(() => {
    entry.settled = true;

    if (
      inFlightRequests.get(key) === entry
    ) {
      inFlightRequests.delete(key);
    }
  });

  inFlightRequests.set(key, entry);

  return subscribeToRequest(
    entry,
    signal
  );
}

// ---------------------------------------------------------
// Backend health endpoint
// ---------------------------------------------------------

export function fetchHealth(signal) {
  return apiRequest('/health', {
    method: 'GET',
    signal,
  });
}
