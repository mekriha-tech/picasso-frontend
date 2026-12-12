"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import useOrderList, { LoadMore } from "@/components/orders/useOrderList";
import { errorMessage } from "@/lib/errors";
import { listNotifications, markNotificationsRead } from "@/lib/notifications-api";
import { safeNext } from "@/lib/redirect";
import useSignedInPage from "@/lib/useSignedInPage";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function NotificationsPage() {
  const router = useRouter();
  const known = useSignedInPage("/notifications");
  const list = useOrderList(listNotifications, known); // a cursor-paged list loader, not only orders
  const [readIds, setReadIds] = useState(() => new Set());
  const [allRead, setAllRead] = useState(false);
  const [error, setError] = useState("");
  const items = list.orders;
  const isUnread = (n) => !n.read_at && !allRead && !readIds.has(n.id);
  const canMarkAll = !allRead && (items.some(isUnread) || Boolean(list.cursor));

  function open(n) {
    if (isUnread(n)) {
      setReadIds((ids) => new Set(ids).add(n.id));
      // Not awaited: following the link must not wait for this, and a failure only leaves it unread.
      markNotificationsRead([n.id]).catch(() => {});
    }
    const target = safeNext(n.link_url); // only our own pages
    if (target) router.push(target);
  }

  async function markAll() {
    setError("");
    try {
      await markNotificationsRead();
      setAllRead(true);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href="/home" className="flex min-h-11 items-center text-muted-foreground">
            ← Home
          </Link>
        }
      />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">Notifications</h1>
          {list.step === "ok" && items.length > 0 && canMarkAll && (
            <button type="button" onClick={markAll} className="min-h-11 text-sm underline underline-offset-2">
              Mark all as read
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-4 text-destructive">
            {error}
          </p>
        )}
        {list.step === "loading" && (
          <p role="status" className="mt-6 text-muted-foreground">
            Loading…
          </p>
        )}
        {list.step === "error" && (
          <p role="alert" className="mt-6 text-destructive">
            {list.message}
          </p>
        )}
        {list.step === "ok" && items.length === 0 && (
          <p className="mt-6 text-muted-foreground">You have no notifications yet.</p>
        )}
        {list.step === "ok" && items.length > 0 && (
          <ul className="mt-6 divide-y divide-border rounded-lg border border-border">
            {items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-muted">
                  <span
                    aria-hidden="true"
                    className={`mt-2 h-2 w-2 shrink-0 rounded-full ${isUnread(n) ? "bg-brand" : "bg-transparent"}`}
                  />
                  <span className="min-w-0 flex-1 break-words">
                    <span className={`block ${isUnread(n) ? "font-semibold" : ""}`}>
                      {n.title}
                      {isUnread(n) && <span className="sr-only"> (unread)</span>}
                    </span>
                    {n.body && <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span>}
                    {n.created_at && (
                      <span className="mt-1 block text-xs text-muted-foreground">{when.format(new Date(n.created_at))}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <LoadMore list={list} />
      </main>
    </div>
  );
}
