export const DEFAULT_AFTER_LOGIN = "/home";

// Only same-site relative paths are accepted, so ?next= can't be used as an open redirect.
export function safeNext(raw) {
  if (typeof raw !== "string") return null;
  if (raw === "/" || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  return raw;
}

export function loginPath(next) {
  return `/login?next=${encodeURIComponent(next)}`;
}

// Where to go after a successful login or signup: the ?next= the visitor came with, else home.
export function postLoginPath() {
  if (typeof window === "undefined") return DEFAULT_AFTER_LOGIN;
  const next = new URLSearchParams(window.location.search).get("next");
  return safeNext(next) ?? DEFAULT_AFTER_LOGIN;
}

// "&next=..." (or "") so the signup page can keep the destination across the email step.
export function forwardNextParam() {
  if (typeof window === "undefined") return "";
  const next = safeNext(new URLSearchParams(window.location.search).get("next"));
  return next ? `&next=${encodeURIComponent(next)}` : "";
}

export const CHANGE_PASSWORD_PATH = "/change-password";
export const ARTIST_HOME = "/studio";

// "/change-password?next=<where they were going>", keeping only a safe same-site target.
export function changePasswordPath(next) {
  const safe = safeNext(next);
  return safe && !safe.startsWith(CHANGE_PASSWORD_PATH)
    ? `${CHANGE_PASSWORD_PATH}?next=${encodeURIComponent(safe)}`
    : CHANGE_PASSWORD_PATH;
}

// Landing page after login or a password change when there is no ?next=.
export function homeFor(user) {
  return user?.artist_profile_id ? ARTIST_HOME : DEFAULT_AFTER_LOGIN;
}

// ?next= if present and safe, otherwise the user's home.
export function nextOrHome(user) {
  if (typeof window === "undefined") return homeFor(user);
  const next = safeNext(new URLSearchParams(window.location.search).get("next"));
  return next ?? homeFor(user);
}

// The safe ?next= of the current page, or null.
export function requestedNext() {
  if (typeof window === "undefined") return null;
  return safeNext(new URLSearchParams(window.location.search).get("next"));
}
