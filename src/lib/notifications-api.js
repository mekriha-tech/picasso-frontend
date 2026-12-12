import { authedRequest } from "./auth-api";

// In-app notifications, per picasso-backend#88.
//   GET  /me/notifications?limit=&cursor= { items: [{ id, kind, title, body, link_url, read_at, created_at }],
//                                           next_cursor, unread_count }, newest first
//   POST /me/notifications/read           { ids?: [...] }, no ids = all; 204

export function listNotifications({ cursor, limit } = {}) {
  const search = new URLSearchParams();
  if (limit) search.set("limit", String(limit));
  if (cursor) search.set("cursor", cursor);
  const query = search.toString();
  return authedRequest(`/api/v1/me/notifications${query ? `?${query}` : ""}`, { method: "GET" });
}

// Lets the bell re-count as soon as something is marked read on this page.
export const NOTIFICATIONS_CHANGED = "notifications:changed";

export async function markNotificationsRead(ids) {
  await authedRequest("/api/v1/me/notifications/read", { body: ids ? { ids } : {} });
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}
