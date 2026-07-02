/**
 * api.js — Thin fetch wrapper with JWT injection
 *
 * Exports `apiFetch(path, options)` as both a named ES module export
 * and a window global for non-module script contexts.
 *
 * Requirements: 4.5
 */

const API_BASE_URL =
  (typeof window !== 'undefined' && window.__API_BASE_URL) ||
  'http://localhost:3000';

/** Key used to store the JWT in localStorage */
const JWT_KEY = 'access_token';

/**
 * Wrapper around `fetch` that:
 *  - Prepends the API base URL to the given path
 *  - Automatically attaches `Authorization: Bearer <token>` when a JWT
 *    is present in localStorage under the key `access_token`
 *
 * @param {string} path     - API path, e.g. '/posts' or '/auth/login'
 * @param {RequestInit} [options] - Standard fetch options (method, body, headers, …)
 * @returns {Promise<Response>}
 */
async function apiFetch(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;

  // Merge caller-supplied headers with our defaults
  const headers = new Headers(options.headers || {});

  // Inject JWT when available
  const token = localStorage.getItem(JWT_KEY);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // Default Content-Type to JSON for requests that carry a body
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(url, { ...options, headers });
}

// ES module export (used by other .js files loaded as type="module")
export { apiFetch, JWT_KEY, API_BASE_URL };

// Also expose on window for plain <script> usage
if (typeof window !== 'undefined') {
  window.apiFetch = apiFetch;
}
