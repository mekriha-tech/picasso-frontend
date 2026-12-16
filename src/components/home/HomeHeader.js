"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import AccountMenu from "@/components/home/AccountMenu";
import NotificationBell from "@/components/NotificationBell";
import Logo from "@/components/Logo";

const EXPLORE = [
  { label: "Master Artists", href: "/artists?tier=master" },
  { label: "Emerging Artists", href: "/artists?tier=emerging" },
  { label: "All Artists", href: "/artists" },
  { label: "Artworks" },
  { label: "Upcoming Exhibition", href: "/gallery" },
  { label: "VR Gallery", href: "/gallery" },
];
const entry = "flex min-h-11 items-center rounded-md px-3 md:min-h-9";

// One set of controls for every width: on a phone, Explore sits beside the account menu and the
// search box takes a row of its own. Home, About and Contact are for wider screens (on a phone the
// logo goes home; About and Contact do not exist yet).
export default function HomeHeader({ user, onSearch, onSignOut }) {
  const [query, setQuery] = useState("");

  return (
    <header className="relative z-20 border-b border-border bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 px-6 md:h-16 md:flex-nowrap md:gap-x-6">
        <Link href="/home" className="flex h-16 shrink-0 items-center">
          <Logo />
        </Link>

        <nav aria-label="Main" className="ml-auto flex items-center gap-6 text-sm md:ml-0">
          <Link href="/home" className="hidden text-brand md:inline">
            Home
          </Link>
          <Explore />
          <span className="hidden text-muted-foreground md:inline">About</span>
          <span className="hidden text-muted-foreground md:inline">Contact</span>
        </nav>

        <form
          role="search"
          className="order-last w-full pb-3 md:order-none md:ml-auto md:w-auto md:max-w-md md:flex-1 md:pb-0"
          onSubmit={(e) => {
            e.preventDefault();
            onSearch(query.trim());
            // Puts away a phone's keyboard so the results can be seen.
            e.currentTarget.querySelector("input").blur();
          }}
        >
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search artworks by title"
            aria-label="Search artworks"
            // 16px on a phone: smaller text makes iOS zoom the page on focus.
            className="h-11 w-full rounded-full border border-border bg-background px-4 text-base md:h-auto md:py-2 md:text-sm"
          />
        </form>

        <div className="flex items-center gap-3">
          {user && (
            <>
              <NotificationBell />
              <AccountMenu user={user} onSignOut={onSignOut} />
            </>
          )}
        </div>
      </div>
    </header>
  );
}

// A disclosure (button + list), like the account menu: Escape, an outside click or tabbing away
// closes it.
function Explore() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointer = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      // relatedTarget is null for clicks in browsers that don't focus links; ignore those.
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center gap-1 px-2 md:px-0"
      >
        Explore <span aria-hidden>▾</span>
      </button>
      {open && (
        <ul
          id={panelId}
          // Opens leftwards on a phone, where the button is near the right edge.
          className="absolute right-0 top-full z-10 mt-2 w-52 rounded-lg border border-border bg-popover p-2 text-sm shadow-md md:left-0 md:right-auto"
        >
          {EXPLORE.map((item) =>
            item.href ? (
              <li key={item.label}>
                <Link href={item.href} onClick={() => setOpen(false)} className={entry}>
                  {item.label}
                </Link>
              </li>
            ) : (
              <li key={item.label} className={`${entry} gap-1 text-muted-foreground`}>
                {item.label} <span className="text-xs">· soon</span>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
