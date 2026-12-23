"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { PROTECTION_CARD } from "@/lib/faq";

const KEY = "canvico_protection_card_dismissed";

const subscribe = (onChange) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};
const stored = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

// A short "Your work is protected" card linking to the FAQ. With `dismissible` it can be closed and
// stays closed in this browser (localStorage, and a blocked or full store is simply ignored).
export default function ProtectionCard({ dismissible = false, className = "" }) {
  // Hidden on the server and until the browser's store has been read, so a dismissed card never flashes.
  const dismissedBefore = useSyncExternalStore(subscribe, stored, () => dismissible);
  const [closed, setClosed] = useState(false);
  if (dismissible && (dismissedBefore || closed)) return null;
  const { title, text, link } = PROTECTION_CARD;
  return (
    <section aria-label={title} className={`rounded-lg border border-border bg-muted p-4 text-sm ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-medium">{title}</h2>
        {dismissible && (
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => {
              setClosed(true);
              try {
                localStorage.setItem(KEY, "1");
              } catch {}
            }}
            className="-m-2 min-h-11 min-w-11 text-lg leading-none text-muted-foreground"
          >
            <span aria-hidden="true">×</span>
          </button>
        )}
      </div>
      <p className="mt-1">{text}</p>
      <p className="mt-2">
        <Link href="/faq" className="underline underline-offset-2">
          {link}
        </Link>
      </p>
    </section>
  );
}
