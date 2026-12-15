import { getApiBaseUrl } from '../utils/env.js';

export class ApiError extends Error {
  constructor(
    message,
    { status = 0, code = 'NETWORK_ERROR', details = null, validationErrors = [] } = {}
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
      const loc = Array.isArray(err?.loc) ? err.loc.join('.') : String(err?.loc || 'request');
      const msg = typeof err?.msg === 'string' ? err.msg : 'Invalid value';
      return { field: loc, message: msg, type: err?.type || 'validation_error' };
    })
    .slice(0, 5);
}

function formatApiErrorMessage(status, payload, validationErrors) {
  const baseMessage = typeof payload?.message === 'string' ? payload.message.trim() : '';

  if (status === 422 && validationErrors.length > 0) {
    const summary = validationErrors
      .slice(0, 2)
      .map((e) => `${e.field}: ${e.message}`)
      .join('; ');
    const base = baseMessage || 'Request validation failed.';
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
    case 409:
      return 'Conflict with current resource or roster state.';
    case 422:
      return 'Request validation failed.';
    default:
      if (status >= 500) {
        return 'A server error occurred while processing the request.';
      }
      return `Request failed with status ${status}.`;
  }
}

let authTokenProvider = null;

export function setAuthTokenProvider(provider) {
  authTokenProvider = provider;
}

const DEMO_SESSION_KEY = 'rosteriq-demo-session';

export function hasFirebaseAuthProvider() {
  return Boolean(authTokenProvider);
}

export function getDemoSessionId() {
  try {
    let existing = window.localStorage.getItem(DEMO_SESSION_KEY);
    if (!existing) {
      existing = 'default';
      window.localStorage.setItem(DEMO_SESSION_KEY, existing);
    }
    return existing;
  } catch {
    return 'default';
  }
}

export function setDemoSessionId(sessionId) {
  const safe = String(sessionId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'default';
  try {
    window.localStorage.setItem(DEMO_SESSION_KEY, safe);
  } catch {
    // Ignore storage errors
  }
  return safe;
}

/**
 * Centralized HTTP client for communicating with the RosterIQ FastAPI backend.
 */
export async function apiRequest(path, options = {}) {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const token = authTokenProvider ? await authTokenProvider().catch(() => null) : null;

  const headers = {
    Accept: 'application/json',
    'X-Demo-Session': getDemoSessionId(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (error) {
    throw new ApiError(
      error?.message || 'Unable to reach the RosterIQ API server.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const validationErrors = extractValidationErrors(payload?.details);
    throw new ApiError(
      formatApiErrorMessage(response.status, payload, validationErrors),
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

export function fetchHealth(signal) {
  return apiRequest('/health', { method: 'GET', signal });
}
