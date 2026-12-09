// Browser calls go to our own origin (/api/* is proxied to the backend by next.config.js) so the
// refresh cookie is first-party. Server-side fetches have no origin, so they hit the backend directly.
// BACKEND_URL is resolved once in next.config.js (staging unless it is the production deploy).
import { ApiError, PASSWORD_CHANGE_REQUIRED } from "./errors";

export const API_BASE_URL = typeof window === "undefined" ? process.env.BACKEND_URL : "";

// The access token lives in memory only, so an XSS bug cannot read it from storage. After a
// reload it is restored from the httpOnly refresh cookie via /auth/refresh (see initSession).
// localStorage holds only a non-secret hint that a session may exist, so visitors who never
// logged in do not hit /auth/refresh on every page load.
const SESSION_HINT_KEY = "picasso_has_session";
const LEGACY_TOKEN_KEY = "picasso_access_token";

export const SESSION_HINT_KEYS = [SESSION_HINT_KEY, LEGACY_TOKEN_KEY];

let accessToken = null;
let restoring = null;
let currentUser = null;
let loadingUser = null;

// ---- Current user (GET /auth/me), cached so guards and pages share one lookup ----------------

export function getCachedUser() {
  return currentUser;
}

export function setCurrentUser(user) {
  currentUser = user;
}

// Resolves to the logged-in user, or null when logged out. Pass { force: true } to re-read it
// (for example after a password change cleared must_change_password).
export async function loadCurrentUser({ force = false } = {}) {
  if (!force && currentUser) return currentUser;
  if (!(await initSession())) return null;
  loadingUser ??= getMe()
    .then((me) => {
      currentUser = me;
      return me;
    })
    .finally(() => {
      loadingUser = null;
    });
  return loadingUser;
}

// ---- Global "password change required" handler --------------------------------------------------
// The backend answers 403 {"detail":"password_change_required"} on every endpoint but a few
// while a temporary password is still in place. Whoever owns navigation (SessionGuard)
// subscribes here and sends the user to /change-password.

const passwordChangeListeners = new Set();

export function onPasswordChangeRequired(listener) {
  passwordChangeListeners.add(listener);
  return () => passwordChangeListeners.delete(listener);
}

function notifyPasswordChangeRequired() {
  if (currentUser) currentUser = { ...currentUser, must_change_password: true };
  for (const listener of passwordChangeListeners) listener();
}

function storage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// Whether it is worth asking the server who this is. True does not mean the session is still valid.
export function hasSessionHint() {
  const store = storage();
  return Boolean(store) && SESSION_HINT_KEYS.some((key) => store.getItem(key) !== null);
}

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token) {
  accessToken = token;
  storage()?.setItem(SESSION_HINT_KEY, "1");
}

export function clearAccessToken() {
  accessToken = null;
  currentUser = null;
  storage()?.removeItem(SESSION_HINT_KEY);
}

// Resolves to the access token, restoring it from the refresh cookie if needed, or null when
// logged out. Await this before deciding whether the visitor is logged in (page load, guards,
// gated actions). Concurrent callers share one refresh.
export function initSession() {
  if (accessToken) return Promise.resolve(accessToken);
  const store = storage();
  if (!store) return Promise.resolve(null);
  // One-off migration: drop a token left in localStorage by older versions.
  if (store.getItem(LEGACY_TOKEN_KEY) !== null) {
    store.removeItem(LEGACY_TOKEN_KEY);
    store.setItem(SESSION_HINT_KEY, "1");
  }
  if (!store.getItem(SESSION_HINT_KEY)) return Promise.resolve(null);
  restoring ??= refreshSession()
    .catch((err) => {
      // Only a 401 means the session is really gone; a network error keeps the hint for next time.
      if (err?.status === 401) clearAccessToken();
      return null;
    })
    .finally(() => {
      restoring = null;
    });
  return restoring;
}

export async function request(
  path,
  options = {},
) {
  const headers = {};
  const isForm = typeof FormData !== "undefined" && options.body instanceof FormData;
  // multipart bodies need the browser to set the Content-Type (with the boundary) itself.
  if (!isForm) headers["Content-Type"] = "application/json";
  if (options.auth) {
    const token = await initSession();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "POST",
      headers,
      credentials: "include",
      ...(options.body === undefined
        ? {}
        : { body: isForm ? options.body : JSON.stringify(options.body) }),
    });
  } catch {
    throw new Error("Network error. Please check your connection.");
  }

  // 204 and other empty bodies parse to null.
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) throw toApiError(res.status, data);

  return data;
}

// Builds the thrown error from a failed response and fires the global password-change handler.
export function toApiError(status, data) {
  const detail = data && typeof data === "object" && "detail" in data ? data.detail : null;
  const error = new ApiError(status, detail);
  if (status === 403 && detail === PASSWORD_CHANGE_REQUIRED) notifyPasswordChangeRequired();
  return error;
}

// The access token lives 15 minutes. Refresh once (via the httpOnly refresh cookie) when an
// authenticated call comes back 401, then retry; if the refresh fails the session is over.
export async function refreshSession() {
  const data = await request("/api/v1/auth/refresh", {});
  setAccessToken(data.access_token);
  return data.access_token;
}

export async function authedRequest(path, options = {}) {
  try {
    return await request(path, { ...options, auth: true });
  } catch (err) {
    if (err?.status !== 401) throw err;
    try {
      await refreshSession();
    } catch {
      clearAccessToken();
      throw err;
    }
    return request(path, { ...options, auth: true });
  }
}

export function checkEmail(email) {
  return request("/api/v1/auth/check-email", {
    body: { email },
  });
}

export function login(email, password) {
  return request("/api/v1/auth/login", {
    body: { email, password },
  });
}

// Exchanges a Google ID token for a session; same response as login (picasso-backend#43).
export function loginWithGoogle(idToken) {
  return request("/api/v1/auth/google", {
    body: { id_token: idToken },
  });
}

export function register(email, password, fullName) {
  return request("/api/v1/auth/register", {
    body: { email, password, full_name: fullName },
  });
}

export function getMe() {
  return authedRequest("/api/v1/auth/me", { method: "GET" });
}

// Success returns { access_token, user } like login. Errors: 400 wrong current password (or a
// Google-only account), 422 password policy.
export function changePassword(currentPassword, newPassword) {
  return authedRequest("/api/v1/auth/password/change", {
    body: { current_password: currentPassword, new_password: newPassword },
  });
}

// For accounts without a password (user.has_password === false). googleCredential is a fresh
// Google ID token (issued within the last 5 minutes, for the account's own email). Success
// returns { access_token, user } like login and sets a new refresh cookie. Errors: 400 already has
// a password, 401 Google sign-in failed, 422 password policy, 503 Google unavailable.
export function setPassword(googleCredential, newPassword) {
  return authedRequest("/api/v1/auth/password/set", {
    body: { google_credential: googleCredential, new_password: newPassword },
  });
}

export function logout() {
  return request("/api/v1/auth/logout", {});
}