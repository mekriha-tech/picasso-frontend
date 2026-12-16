"use client";

import Link from "next/link";
import { useState } from "react";
import Logo from "@/components/Logo";
import ArtImage from "@/components/ArtImage";
import Avatar from "@/components/Avatar";
import WishlistButton from "@/components/WishlistButton";
import { Estimate } from "@/components/Price";
import LegalLinks from "@/components/legal/LegalLinks";
import MasterBadge from "@/components/MasterBadge";
import { unavailableLabel } from "@/lib/availability";
import { formatINR } from "@/lib/format";
import { cardImage } from "@/lib/images";

const TAGS = { sale: "Sale", auction: "Showcase", display: "Showcase" };

export function Section({ title, action, children }) {
  return (
    <section className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Tabs({ tabs, active, onChange, label = "Artworks view" }) {
  return (
    <div role="group" aria-label={label} className="mb-6 flex gap-6 text-sm">
      {tabs.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          aria-pressed={t === active}
          className={`min-h-11 outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            t === active ? "border-b-2 border-foreground font-medium" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

// Horizontal scroller, as in the design. Scrolls with touch, trackpad or keyboard.
// `relative` keeps the cards' screen-reader-only labels (position: absolute) inside the scroller:
// without it they widen the whole page on a phone.
export function Rail({ children, label }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="relative flex snap-x gap-6 overflow-x-auto pb-4"
    >
      {children}
    </div>
  );
}

// `className` sets the width: the default fits a horizontal rail, pass "w-full" inside a grid.
export function RailCard({ artwork, onWishlistChange, className = "w-56 shrink-0 snap-start md:w-60" }) {
  const [wishNote, setWishNote] = useState("");
  const price = formatINR(artwork.price ?? artwork.sold_price);
  const tag = unavailableLabel(artwork) ?? TAGS[artwork.listing_type] ?? artwork.badge;
  return (
    <article className={className}>
      <Link href={`/artworks/${artwork.slug}`} className="relative block aspect-[4/5] overflow-hidden rounded-md bg-card">
        <ArtImage src={cardImage(artwork)} alt={artwork.title} className="h-full w-full object-cover bg-card!" />
        <span className="absolute left-2 top-2 rounded bg-brand px-2 py-0.5 text-xs text-brand-foreground">
          {tag}
        </span>
      </Link>
      <div className="mt-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{artwork.title}</h3>
          <p className="truncate text-xs text-muted-foreground">
            By{" "}
            <Link href={`/artists/${artwork.artist?.slug}`} className="hover:underline">
              {artwork.artist?.display_name}
            </Link>
          </p>
          <MasterBadge of={artwork} className="mt-0.5" />
          <p className="mt-0.5 text-xs text-brand">{price ?? "Not for sale"}</p>
          <Estimate amount={artwork.price ?? artwork.sold_price} className="block text-xs text-muted-foreground" />
        </div>
        <div className="flex shrink-0 gap-1.5">
          <WishlistButton artwork={artwork} onChange={onWishlistChange} onError={setWishNote} />
          <Link
            href={`/artworks/${artwork.slug}`}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-xs text-background"
          >
            <span className="sr-only">View {artwork.title}</span>
            <span aria-hidden>↗</span>
          </Link>
        </div>
      </div>
      {wishNote && (
        <p role="status" className="mt-1 text-xs text-muted-foreground">
          {wishNote}
        </p>
      )}
    </article>
  );
}

// A large round profile photo (initials in a round placeholder when there is none), the name and
// the medium beneath. The whole tile is the link to the artist's page. `className` sets the width:
// the default fits a horizontal rail, pass "w-full" inside a grid.
export function ArtistTile({ artist, className = "w-36 shrink-0 snap-start md:w-44" }) {
  return (
    <div className={className}>
      <Link
        href={`/artists/${artist.slug}`}
        className="group flex min-h-11 flex-col items-center gap-3 rounded-xl p-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="rounded-full ring-1 ring-border transition-shadow group-hover:ring-2 group-hover:ring-border-strong">
          <Avatar src={artist.avatar_url} name={artist.display_name} size={120} decorative />
        </span>
        <span className="min-w-0 max-w-full">
          <span className="block break-words text-sm font-semibold leading-snug group-hover:underline">
            {artist.display_name}
          </span>{" "}
          {artist.primary_medium && (
            <span className="mt-0.5 block break-words text-xs text-muted-foreground">{artist.primary_medium}</span>
          )}
          <MasterBadge of={artist} className="mt-1" />
        </span>
      </Link>
    </div>
  );
}

// For sections the backend cannot feed yet (exhibitions, testimonials).
export function ComingSoon({ children }) {
  return (
    <div className="rounded-lg border border-dashed border-border-strong px-6 py-10 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

// The published galleries, each opening on the gallery page. With none (or if they cannot be read),
// one link to the built-in gallery.
export function Galleries({ galleries }) {
  if (!galleries.length) {
    return (
      <Link href="/gallery" className="inline-flex min-h-11 items-center text-sm font-medium">
        Visit the VR gallery →
      </Link>
    );
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {galleries.map((g) => (
        <li key={g.slug}>
          <Link href={`/gallery?g=${encodeURIComponent(g.slug)}`} className="block rounded-lg border border-border p-4 hover:bg-muted">
            {g.cover_image_url && (
              <ArtImage src={g.cover_image_url} alt="" className="mb-3 aspect-video w-full rounded-md object-cover" />
            )}
            <span className="block font-medium">{g.title}</span>
            {g.description && <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">{g.description}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function HomeFooter() {
  return (
    <footer className="mt-10 border-t border-border bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-10 md:flex-row md:justify-between">
        <div className="max-w-sm">
          <Logo className="h-14" sizes="132px" />
          <p className="mt-2 text-sm text-muted-foreground">
            Experience original art in a VR gallery. Discover and buy artwork that moves you.
          </p>
        </div>
        <div className="flex gap-12 text-sm">
          {["Explore", "Join", "Support"].map((h) => (
            <div key={h}>
              <p className="font-semibold">{h}</p>
              <p className="mt-3 text-muted-foreground">Coming soon</p>
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-6 pb-8 text-xs text-muted-foreground">
        <p>© Canvico. All Rights Reserved.</p>
        <LegalLinks />
      </div>
    </footer>
  );
}
