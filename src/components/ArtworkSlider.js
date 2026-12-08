"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import ArtImage from "@/components/ArtImage";
import { unavailableLabel } from "@/lib/availability";

export const ADVANCE_MS = 6000;
const SWIPE = 50;
const REDUCED = "(prefers-reduced-motion: reduce)";

const subscribe = (onChange) => {
  const query = window.matchMedia?.(REDUCED);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  useSyncExternalStore(
    subscribe,
    () => Boolean(window.matchMedia?.(REDUCED).matches),
    () => true, // on the server, assume no motion
  );

const control = "inline-flex h-11 min-w-11 items-center justify-center rounded-full border border-border-strong px-3 text-sm";

// A slider of paintings, each shown whole. `works` are catalogue cards that have an image.
// Auto-advance pauses on hover and focus, has a pause button, and is off for reduced motion.
export default function ArtworkSlider({ works, label }) {
  const [at, setAt] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const touch = useRef(null);
  const swiped = useRef(false);

  const count = works.length;
  const index = at % count;
  const many = count > 1;
  const rotating = many && !reduced && !paused && !hovered && !focused;
  const go = (step) => setAt((index + step + count) % count);

  useEffect(() => {
    if (!rotating) return undefined;
    const timer = setTimeout(() => setAt((index + 1) % count), ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [rotating, index, count]);

  // Only the current painting and its neighbours are in the page, so the rest are not downloaded.
  const mounted = new Set([index, (index + 1) % count, (index - 1 + count) % count]);
  const current = works[index];
  const unavailable = unavailableLabel(current);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      onPointerEnter={(e) => e.pointerType !== "touch" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocused(false)}
      onKeyDown={(e) => {
        if (!many || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
        e.preventDefault();
        go(e.key === "ArrowLeft" ? -1 : 1);
      }}
    >
      <div
        data-testid="slides"
        className="relative aspect-[4/5] touch-pan-y overflow-hidden bg-muted"
        onPointerDown={(e) => {
          swiped.current = false;
          touch.current = e.pointerType === "touch" ? e.clientX : null;
        }}
        onPointerUp={(e) => {
          if (touch.current === null || !many) return;
          const dx = e.clientX - touch.current;
          touch.current = null;
          if (Math.abs(dx) < SWIPE) return;
          swiped.current = true;
          go(dx < 0 ? 1 : -1);
        }}
        onClickCapture={(e) => swiped.current && e.preventDefault()}
      >
        {works.map((work, i) =>
          mounted.has(i) ? (
            <Link
              key={work.id}
              href={`/artworks/${work.slug}`}
              draggable={false}
              inert={i !== index}
              aria-hidden={i !== index}
              className={`absolute inset-0 motion-safe:transition-opacity motion-safe:duration-700 ${i === index ? "opacity-100" : "opacity-0"}`}
            >
              <ArtImage src={work.primary_image_url} alt={work.title} className="h-full w-full object-contain" />
            </Link>
          ) : null,
        )}
      </div>

      <div aria-live={rotating ? "off" : "polite"} className="mt-3 flex items-baseline justify-between gap-3 text-sm">
        <Link href={`/artworks/${current.slug}`} className="min-w-0 truncate font-medium underline-offset-2 hover:underline">
          {current.title}
        </Link>
        {unavailable && (
          <span className="mr-auto shrink-0 rounded bg-brand px-2 py-0.5 text-xs text-brand-foreground">{unavailable}</span>
        )}
        {many && (
          <p className="shrink-0 text-muted-foreground">
            <span className="sr-only">Painting </span>
            {index + 1} of {count}
          </p>
        )}
      </div>

      {many && (
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => go(-1)} aria-label="Previous painting" className={control}>
            ‹
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next painting" className={control}>
            ›
          </button>
          {!reduced && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Play slideshow" : "Pause slideshow"}
              className={`${control} ml-auto`}
            >
              {paused ? "Play" : "Pause"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
