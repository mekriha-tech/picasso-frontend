"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { PROTECT_CLASS, protectProps } from "@/lib/protect";
import { getMyPublicSlug } from "@/lib/artist-self";

function initials(name) {
  return String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const item = "flex min-h-11 w-full items-center rounded-md px-2 text-left hover:bg-muted";

// The signed-in part of a public header: a "Studio" link on desktop for artists, and the avatar
// menu. Only things that exist are listed. A disclosure (button + list of links), so Tab moves
// through it as through any links; Escape, an outside click or tabbing away closes it.
export default function AccountMenu({ user, onSignOut }) {
  const isArtist = Boolean(user.artist_profile_id);
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();
  const name = user.full_name || user.email;

  // /auth/me has no public slug; read it the first time the menu is opened. It stays null, and the
  // "public page" entry out, until the artist has an approved work.
  useEffect(() => {
    if (!open || !isArtist || slug) return undefined;
    let live = true;
    getMyPublicSlug()
      .then((publicSlug) => live && setSlug(publicSlug))
      .catch(() => {
        // Without the slug the "public page" entry is left out; it is retried on the next open.
      });
    return () => {
      live = false;
    };
  }, [open, isArtist, slug]);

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

  const links = isArtist
    ? [
        { href: "/studio", label: "Artist Studio", strong: true },
        { href: "/studio/artworks", label: "My Artworks" },
        { href: "/studio/profile", label: "Edit profile" },
        ...(slug ? [{ href: `/artists/${slug}`, label: "View my public page" }] : []),
      ]
    : [];
  // For everyone, whichever way they sign in.
  links.push({ href: "/orders", label: "My orders" });
  links.push({ href: "/quotes", label: "My shipping quotes" });
  links.push({ href: "/wishlist", label: "My wishlist" });
  links.push({ href: "/questions", label: "Ask a question" });
  links.push({ href: "/account/password", label: "Password" });

  return (
    <>
      {isArtist && (
        <Link href="/studio" className="hidden rounded-full border border-border-strong px-4 py-1.5 text-sm md:inline-block">
          Studio
        </Link>
      )}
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
          aria-label="Account menu"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((o) => !o)}
          className="flex h-11 w-11 items-center justify-center rounded-full"
        >
          <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-brand text-xs text-brand-foreground">
            {user.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatar_url} alt="" {...protectProps} className={`h-full w-full object-cover ${PROTECT_CLASS}`} />
            ) : (
              initials(name) || "?"
            )}
          </span>
        </button>
        {open && (
          <div
            id={panelId}
            className="absolute right-0 top-full z-30 mt-2 w-60 rounded-lg border border-border bg-popover p-2 text-sm text-foreground shadow-md"
          >
            <div className="px-2 pb-2 pt-1">
              <p className="break-words font-medium">{name}</p>
              <p className="text-xs text-muted-foreground">{isArtist ? "Artist" : "Collector"}</p>
            </div>
            <ul className="border-t border-border pt-1">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={() => setOpen(false)} className={`${item} ${link.strong ? "font-semibold" : ""}`}>
                    {link.label}
                  </Link>
                </li>
              ))}
              <li className="mt-1 border-t border-border pt-1">
                <button type="button" onClick={onSignOut} className={item}>
                  Logout
                </button>
              </li>
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
