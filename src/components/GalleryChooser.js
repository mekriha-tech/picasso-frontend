"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { galleryPath } from "@/app/gallery/GalleryContent";
import { loginPath } from "@/lib/redirect";

const item = "flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left hover:bg-muted";

// The one "Enter the gallery" button of a banner. With none or one published gallery it goes
// straight to /gallery. With two or more it opens a short list of them, in the order the admin set,
// by title. `galleries` is GET /exhibitions: for a guest every gallery but the first is `locked`; its
// entry then says "Log in to enter" and leads to login, which brings the visitor back to that gallery.
// A disclosure (button + links), like the Explore menu: Escape, an outside click or tabbing away closes it.
export default function GalleryChooser({ galleries = [], label = "Enter the gallery", className = "", align = "right" }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listId = useId();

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

  if (galleries.length < 2) {
    return (
      <Link href="/gallery" className={className}>
        {label}
      </Link>
    );
  }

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
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`${className} flex w-full items-center justify-center gap-2`}
      >
        {label} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <ul
          id={listId}
          className={`absolute ${align === "left" ? "left-0" : "right-0"} top-full z-30 mt-2 w-64 max-w-[calc(100vw-3rem)] rounded-lg border border-border bg-popover p-2 text-sm text-foreground shadow-md`}
        >
          {galleries.map((g, i) => {
            const title = g.title || `Gallery ${i + 1}`;
            return (
              <li key={g.slug}>
                {g.locked ? (
                  <Link href={loginPath(galleryPath(g.slug))} onClick={() => setOpen(false)} className={item}>
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="5" y="11" width="14" height="9" rx="2" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                    <span className="min-w-0">
                      <span className="block break-words">{title}</span>
                      <span className="block text-xs text-muted-foreground">Log in to enter</span>
                    </span>
                  </Link>
                ) : (
                  <Link href={galleryPath(g.slug)} onClick={() => setOpen(false)} className={item}>
                    <span className="min-w-0 break-words">{title}</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
