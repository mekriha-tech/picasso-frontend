"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { VR_GALLERY } from "@/lib/vr-gallery";

// Does the embedded viewer lack its own full screen button here? Its code shows that button only
// when the user agent is not an iPhone, iPad or iPod (it hides it there whatever the browser
// supports), and its button needs the browser's Fullscreen API. We mirror both tests so that our
// button appears exactly where theirs is missing, and never beside it.
function viewerLacksFullscreenButton() {
  if (/iphone|ipad|ipod/i.test(navigator.userAgent || "")) return true;
  return !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}

const subscribeNever = () => () => {};

// While the overlay is open, nothing behind it can be reached with Tab or a screen reader: every
// sibling along the way from `node` up to <body> is made inert. Returns the undo.
function inertAround(node) {
  const changed = [];
  for (let el = node; el && el !== document.body; el = el.parentElement) {
    for (const sibling of el.parentElement?.children ?? []) {
      if (sibling !== el && !sibling.hasAttribute("inert")) {
        sibling.setAttribute("inert", "");
        changed.push(sibling);
      }
    }
  }
  return () => changed.forEach((el) => el.removeAttribute("inert"));
}

// The VR gallery (an external viewer in an iframe) with a full screen button of our own for where
// the viewer has none, notably iPhones, which have no full screen for web pages at all.
//
// Full screen here is a fixed overlay over the whole screen (100dvh). The iframe is not moved or
// re-created, only its container is restyled, so the visitor keeps their place in the gallery.
//
// `loginHref` is set for guests: the overlay then carries the page's login prompt, which it covers.
// `headset` is set for a vendor_embed gallery from the API: the viewer may then use the headset
// sensors, and we offer the tour in its own tab, which headset browsers handle better than a frame.
export default function VrGallery({ title = VR_GALLERY.title, url = VR_GALLERY.url, loginHref = null, headset = false }) {
  // Read from the browser, so false on the server and until hydrated; the answer never changes.
  const needsButton = useSyncExternalStore(subscribeNever, viewerLacksFullscreenButton, () => false);
  const [open, setOpen] = useState(false);
  const stageRef = useRef(null);
  const openerRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const opener = openerRef.current;
    const html = document.documentElement;
    const before = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const restoreInert = inertAround(stageRef.current);
    closeRef.current?.focus();

    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      restoreInert();
      [html.style.overflow, document.body.style.overflow] = before;
      opener?.focus();
    };
  }, [open]);

  return (
    <>
      {/* The placeholder keeps the page's layout while the stage is fixed over the screen.
          60% of the width (min 324px) tall, matching the provider's embed code. */}
      <div className="relative h-0 w-full pt-[max(60%,324px)]">
        <div
          ref={stageRef}
          role={open ? "dialog" : undefined}
          aria-modal={open ? "true" : undefined}
          aria-label={open ? title : undefined}
          className={`flex flex-col bg-black ${
            open ? "fixed left-0 top-0 z-50 h-dvh w-screen" : "absolute inset-0 overflow-hidden rounded-lg"
          }`}
        >
          {open && (
            <div className="flex shrink-0 items-center justify-between gap-3 bg-neutral-950 pb-1 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.25rem,env(safe-area-inset-top))] text-white">
              {/* On a narrow screen the login button takes the title's place. */}
              <p className={`min-w-0 flex-1 truncate text-sm ${loginHref ? "hidden sm:block" : ""}`}>{title}</p>
              {loginHref && (
                <Link
                  href={loginHref}
                  className="flex min-h-11 shrink-0 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
                >
                  Log in to discover more
                </Link>
              )}
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                className="ml-auto flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-white/70 px-5 text-sm font-medium"
              >
                <span aria-hidden="true">✕</span> Close
              </button>
            </div>
          )}
          <iframe
            src={url}
            title={title}
            className="min-h-0 w-full flex-1 border-0"
            allow={headset ? "fullscreen; autoplay; xr-spatial-tracking" : "fullscreen; autoplay"}
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
          />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        {needsButton && (
          <button
            ref={openerRef}
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
          >
            Full screen
          </button>
        )}
        {headset && url.startsWith("https://") && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center rounded-full border border-border-strong px-6 text-sm font-medium"
          >
            Open in a new tab (best for VR headsets)
          </a>
        )}
        <p className="text-sm text-muted-foreground">
          {needsButton
            ? "Use the controls inside the gallery to look around, or press Full screen."
            : "Use the controls inside the gallery to look around, or use its full screen button."}
        </p>
        {headset && url.startsWith("https://") && (
          <p className="w-full text-sm text-muted-foreground">
            Using a VR headset? Open the gallery in the headset&apos;s browser with this link, then look for the VR or
            Enter VR button inside it.
          </p>
        )}
      </div>
    </>
  );
}
