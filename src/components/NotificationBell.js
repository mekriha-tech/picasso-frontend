"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { listNotifications, NOTIFICATIONS_CHANGED } from "@/lib/notifications-api";

export const POLL_MS = 60_000;

// The bell for a signed-in header, with the unread count. It re-reads when the header appears, when
// `refreshKey` changes (a header that stays across pages passes the path), when the tab gets focus
// and once a minute while the tab is visible. A failed read just leaves the last count.
export default function NotificationBell({ refreshKey }) {
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    listNotifications({ limit: 1 })
      .then((page) => setUnread(Number(page?.unread_count) || 0))
      .catch(() => {
        // offline, or the endpoint is not there: keep what we had
      });
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, refreshKey]);

  useEffect(() => {
    const whenVisible = () => document.visibilityState === "visible" && refresh();
    const timer = setInterval(whenVisible, POLL_MS);
    window.addEventListener("focus", whenVisible);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", whenVisible);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
    };
  }, [refresh]);

  return (
    <Link
      href="/notifications"
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-muted"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
        <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9" />
        <path d="M10 20a2.2 2.2 0 0 0 4 0" />
      </svg>
      {unread > 0 && (
        <span aria-hidden="true" className="absolute right-0.5 top-1 min-w-4 rounded-full bg-brand px-1 text-center text-[10px] leading-4 text-brand-foreground">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
