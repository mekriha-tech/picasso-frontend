"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { cardImage } from "@/lib/images";
import { PROTECT_CLASS, protectProps } from "@/lib/protect";

const MAX_WORKS = 10;
const SECONDS_PER_ROOM = 12; // rooms are about twice as wide as a painting
const SECONDS_PER_WORK = 6;

// Views of the VR gallery that lead the wall (1493x640, shown whole).
const ROOMS = [
  {
    src: "/vr/gallery-skylight.webp",
    alt: "Visitors in VR headsets viewing paintings in a white gallery under a glass roof",
  },
  {
    src: "/vr/gallery-atrium.webp",
    alt: "A two-storey gallery hung with large abstract paintings, with benches and a floating sculpture",
  },
];

// The VR gallery wall: wide views of the rooms ("Step inside"), then published paintings, framed
// and shown whole. It drifts slowly; the drift stops on hover, focus or the pause button, and for
// reduced motion the wall is a plain scroller (globals.css). The two rooms alone are wider than
// any wall, so the loop never shows a gap.
// `works` are catalogue cards; `tone` matches the surface behind the wall.
export default function GalleryWall({ works, tone = "dark" }) {
  const [broken, setBroken] = useState([]);
  const [paused, setPaused] = useState(false);
  const dark = tone === "dark";

  const paintings = [...new Map(works.map((w) => [w.id, w])).values()]
    .filter((w) => cardImage(w) && !broken.includes(w.id))
    .slice(0, MAX_WORKS);
  const seconds = ROOMS.length * SECONDS_PER_ROOM + paintings.length * SECONDS_PER_WORK;
  const shadow = dark ? "shadow-[0_10px_24px_rgba(0,0,0,0.6)]" : "shadow-md ring-1 ring-border";

  // One half of the loop. The `copy` half is hidden from screen readers and the tab order.
  const half = (copy) => (
    <ul aria-hidden={copy || undefined} className={`flex items-center ${copy ? "wall-copy" : ""}`}>
      {ROOMS.map((room, i) => (
        <li key={room.src} className="shrink-0 px-2 md:px-3">
          {/* As tall as a framed painting, but never wider than the wall (cqw). */}
          <Link
            href="/gallery"
            tabIndex={copy ? -1 : undefined}
            className={`relative block w-[min(20.4rem,calc(100cqw-2rem))] md:w-[min(30.3rem,calc(100cqw-3rem))] ${shadow}`}
          >
            <Image
              src={room.src}
              alt={copy ? "" : room.alt}
              width={1493}
              height={640}
              sizes="(min-width: 768px) 485px, 326px"
              loading={i === 0 && !copy ? "eager" : "lazy"}
              className="block h-auto w-full"
            />
            <span className="absolute bottom-1 left-1 rounded-full bg-neutral-950/75 px-2 py-0.5 text-[0.65rem] font-medium text-white md:bottom-2 md:left-2 md:px-3 md:py-1 md:text-xs">
              Step inside <span aria-hidden="true">→</span>
            </span>
          </Link>
        </li>
      ))}
      {paintings.map((work) => (
        <li key={work.id} className="shrink-0 px-2 md:px-3">
          <Link
            href={`/artworks/${work.slug}`}
            tabIndex={copy ? -1 : undefined}
            className={`block bg-white p-1.5 md:p-2 ${shadow}`}
          >
            {/* Plain <img>: artwork URLs come from arbitrary hosts (see ArtImage). Not lazy: its
                width is unknown until it loads, and a late load would jolt the moving wall. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cardImage(work)}
              alt={copy ? "" : work.title}
              onError={() => setBroken((ids) => [...ids, work.id])}
              {...protectProps}
              className={`block h-32 w-auto min-w-20 max-w-52 object-contain md:h-48 md:min-w-24 md:max-w-80 ${PROTECT_CLASS}`}
            />
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="relative">
      <div
        role="region"
        aria-label="Preview of the virtual gallery"
        data-paused={paused}
        // Focusing an off-screen slide scrolls the wall to it; undo that when focus leaves.
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && (e.currentTarget.scrollLeft = 0)}
        className={`wall @container flex h-44 items-center overflow-hidden rounded-lg md:h-60 ${
          dark ? "bg-gradient-to-b from-white/10 to-white/5" : "bg-card shadow-sm"
        }`}
      >
        {/* Two identical halves: sliding by one half loops without a seam. */}
        <div className="wall-track" style={{ "--wall-duration": `${seconds}s` }}>
          {half(false)}
          {half(true)}
        </div>
      </div>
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
    </div>
  );
}
