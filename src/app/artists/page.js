"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import { ArtistTile } from "@/components/home/Rails";
import { getAccessToken } from "@/lib/auth-api";
import { listArtists } from "@/lib/catalogue-api";
import { loginPath } from "@/lib/redirect";
import { EMERGING, MASTER, TIERS, TRUST_LINE, validTier } from "@/lib/tier";

// One tier's artists, with paging. Tiers are never mixed in a grid: "All" shows one section per tier.
// In the "All" view (hideIfEmpty) a tier with nobody in it leaves no heading or intro behind.
function TierSection({ tier, title, loggedIn, onLoaded, hideIfEmpty }) {
  const pathname = usePathname();
  const [artists, setArtists] = useState(null);
  const [nextCursor, setNextCursor] = useState(null);
  const [teaser, setTeaser] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    listArtists({ tier, limit: 12 })
      .then((page) => {
        if (!live) return;
        setArtists(page.items);
        setNextCursor(page.next_cursor);
        setTeaser(!!page.teaser);
        onLoaded(tier, page.items.length);
      })
      .catch((err) => live && setError(err?.message ?? "Something went wrong. Please try again."));
    return () => {
      live = false;
    };
  }, [tier, onLoaded]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const page = await listArtists({ tier, limit: 12, cursor: nextCursor });
      setArtists((prev) => [...prev, ...page.items]);
      setNextCursor(page.next_cursor);
    } catch (err) {
      setError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  if (hideIfEmpty && !error && !artists?.length) return null;

  return (
    <section aria-label={title} className="mb-14">
      <h2 className="mb-6 text-2xl font-semibold tracking-tight md:text-3xl">{title}</h2>
      {tier === EMERGING && <p className="-mt-3 mb-6 max-w-2xl text-sm text-muted-foreground">Start your collection with new voices.</p>}
      {error && (
        <p role="alert" className="mb-6 text-destructive">
          {error}
        </p>
      )}
      {!artists && !error && <p className="text-muted-foreground">Loading…</p>}
      {artists?.length === 0 && <p className="text-muted-foreground">No artists to show yet.</p>}
      {artists?.length > 0 && (
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {artists.map((a) => (
            <ArtistTile key={a.slug} artist={a} className="w-full" />
          ))}
        </div>
      )}
      {nextCursor && (
        <div className="mt-10 text-center">
          <button type="button" onClick={loadMore} disabled={loadingMore} className="rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground">
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
      {/* Logged out, the API returns a fixed preview and refuses paging. */}
      {teaser && !loggedIn && (
        <p className="mt-10 text-center text-sm text-muted-foreground">
          Showing a preview.{" "}
          <Link href={loginPath(pathname)} className="underline">
            Log in
          </Link>{" "}
          to see all artists.
        </p>
      )}
    </section>
  );
}

export default function ArtistsPage() {
  const [tier, setTier] = useState(""); // "" = all | master | emerging, from ?tier=
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    // Read after mount, so the server and the first client render agree.
    const t = validTier(new URLSearchParams(window.location.search).get("tier"));
    Promise.resolve().then(() => {
      setTier(t);
      setReady(true);
    });
  }, []);
  const [counts, setCounts] = useState({}); // tier -> how many the first page returned
  // A first request has been answered, so the token (if any) is settled.
  const settled = useCallback((loaded, count) => {
    setLoggedIn(!!getAccessToken());
    setCounts((c) => ({ ...c, [loaded]: count }));
  }, []);

  function choose(value) {
    setTier(value);
    window.history.replaceState(null, "", value ? `/artists?tier=${value}` : "/artists");
  }

  const shown = tier ? TIERS.filter((t) => t.value === tier) : TIERS;
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href={loggedIn ? "/home" : "/"} className="text-muted-foreground">
            ← Gallery
          </Link>
        }
      />
      <main className="mx-auto max-w-7xl px-6 py-10">
        <h1 className="mb-4 text-3xl font-semibold tracking-tight md:text-4xl">Artists</h1>
        <p className="mb-6 max-w-2xl text-sm text-muted-foreground">{TRUST_LINE}</p>
        <div role="group" aria-label="Artists" className="mb-10 flex flex-wrap gap-2 text-sm">
          {[{ value: "", label: "All" }, ...TIERS].map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={tier === t.value}
              onClick={() => choose(t.value)}
              className={`min-h-11 rounded-full border px-4 ${tier === t.value ? "border-foreground font-medium" : "border-border text-muted-foreground"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {ready &&
          shown.map((t) => (
            <TierSection key={t.value} tier={t.value} title={t.label} loggedIn={loggedIn} onLoaded={settled} hideIfEmpty={!tier} />
          ))}
        {!tier && counts[MASTER] === 0 && counts[EMERGING] === 0 && <p className="text-muted-foreground">No artists to show yet.</p>}
      </main>
    </div>
  );
}
