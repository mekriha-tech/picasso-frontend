"use client";

import Link from "next/link";
import { useState } from "react";
import { cardImage } from "@/lib/images";

const MAX_WORKS = 10;
const MIN_TO_MOVE = 3; // fewer hang still, in the middle of the wall
const MIN_PER_LOOP = 8; // short lists are repeated so the wall never shows a gap
const SECONDS_PER_WORK = 6;

// Paintings framed on a wall, each shown whole. They drift slowly; the drift stops on hover,
// focus or the pause button, and for reduced motion the wall is a plain scroller (globals.css).
// `works` are catalogue cards; `tone` matches the surface behind the wall.
export default function GalleryWall({ works, tone = "dark" }) {
  const [broken, setBroken] = useState([]);
  const [paused, setPaused] = useState(false);
  const dark = tone === "dark";

  const shown = [...new Map(works.map((w) => [w.id, w])).values()]
    .filter((w) => cardImage(w) && !broken.includes(w.id))
    .slice(0, MAX_WORKS);
  const moving = shown.length >= MIN_TO_MOVE;
  const loop = moving ? Array.from({ length: Math.ceil(MIN_PER_LOOP / shown.length) }, () => shown).flat() : shown;
  const surface = dark ? "bg-gradient-to-b from-white/10 to-white/5" : "bg-card shadow-sm";

  if (!shown.length) {
    return (
      <div className={`flex h-44 items-center justify-center rounded-lg px-4 text-center text-sm md:h-60 ${surface} ${dark ? "text-white/60" : "text-muted-foreground"}`}>
        Paintings will hang here soon.
      </div>
    );
  }

  // `copy` hangings only fill out the loop: hidden from screen readers and the tab order.
  const hang = (work, copy, key) => (
    <li key={key} aria-hidden={copy || undefined} className={`shrink-0 px-2 md:px-3 ${copy ? "wall-copy" : ""}`}>
      <Link
        href={`/artworks/${work.slug}`}
        tabIndex={copy ? -1 : undefined}
        className={`block bg-white p-1.5 md:p-2 ${dark ? "shadow-[0_10px_24px_rgba(0,0,0,0.6)]" : "shadow-md ring-1 ring-border"}`}
      >
        {/* Plain <img>: artwork URLs come from arbitrary hosts (see ArtImage). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={cardImage(work)}
          alt={copy ? "" : work.title}
          onError={() => setBroken((ids) => [...ids, work.id])}
          className="block h-32 w-auto min-w-20 max-w-52 object-contain md:h-48 md:min-w-24 md:max-w-80"
        />
      </Link>
    </li>
  );

  return (
    <div className="relative">
      <div
        role="region"
        aria-label="Preview of the virtual gallery"
        data-paused={paused}
        // Focusing an off-screen work scrolls the wall to it; undo that when focus leaves.
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && (e.currentTarget.scrollLeft = 0)}
        className={`wall flex h-44 items-center overflow-hidden rounded-lg md:h-60 ${surface}`}
      >
        {moving ? (
          <div className="wall-track" style={{ "--wall-duration": `${loop.length * SECONDS_PER_WORK}s` }}>
            {/* Two identical halves: sliding by one half loops without a seam. */}
            <ul className="flex items-center">{loop.map((w, i) => hang(w, i >= shown.length, i))}</ul>
            <ul aria-hidden="true" className="wall-copy flex items-center">
              {loop.map((w, i) => hang(w, true, i))}
            </ul>
          </div>
        ) : (
          <ul className="mx-auto flex items-center">{loop.map((w) => hang(w, false, w.id))}</ul>
        )}
      </div>
      {moving && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play slideshow" : "Pause slideshow"}
          className={`wall-pause absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full text-[0.65rem] ${
            dark ? "bg-neutral-950/70 text-white/80" : "border border-border bg-card text-muted-foreground"
          }`}
        >
          <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
        </button>
      )}
    </div>
  );
}
