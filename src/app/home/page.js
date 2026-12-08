"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import GatedAction from "@/components/GatedAction";
import Logo from "@/components/Logo";
import GalleryWall from "@/components/home/GalleryWall";
import HomeHeader from "@/components/home/HomeHeader";
import { ArtistTile, ComingSoon, HomeFooter, Rail, RailCard, Section, Tabs } from "@/components/home/Rails";
import { clearAccessToken, getMe, initSession, logout } from "@/lib/auth-api";
import { getFeatured, listArtists, listArtworks } from "@/lib/catalogue-api";
import { loginPath } from "@/lib/redirect";

const pill = "rounded-full px-4 py-2 text-sm sm:px-5";

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [featured, setFeatured] = useState(null);
  const [artworks, setArtworks] = useState([]);
  const [wall, setWall] = useState([]); // the hero paintings: unaffected by search
  const [artists, setArtists] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [query, setQuery] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [heroNote, setHeroNote] = useState("");

  // Normal users (viewers/buyers) and artists share this page; artists get an extra hero action.
  const isArtist = Boolean(user?.artist_profile_id);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!(await initSession())) {
          if (active) router.replace(loginPath("/home"));
          return;
        }
        const me = await getMe();
        const [feat, list, artistList] = await Promise.all([
          getFeatured(),
          listArtworks({ limit: 12 }),
          listArtists({ limit: 6 }).catch(() => ({ items: [] })),
        ]);
        if (!active) return;
        setUser(me);
        setFeatured(feat);
        setArtworks(list.items);
        setWall([...(feat.sale ?? []), ...(feat.auction ?? []), ...(feat.display ?? []), ...list.items]);
        setNextCursor(list.next_cursor);
        setArtists(artistList.items);
      } catch (err) {
        if (!active) return;
        if (err?.status === 401) {
          clearAccessToken();
          router.replace(loginPath("/home"));
        } else {
          setError(err?.message ?? "Something went wrong. Please try again.");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  async function search(q) {
    setQuery(q);
    setError("");
    try {
      const page = await listArtworks({ limit: 12, q });
      setArtworks(page.items);
      setNextCursor(page.next_cursor);
    } catch (err) {
      setError(err?.message ?? "Something went wrong. Please try again.");
    }
  }

  async function loadMore() {
    setLoadingMore(true);
    try {
      const page = await listArtworks({ limit: 12, cursor: nextCursor, q: query });
      setArtworks((prev) => [...prev, ...page.items]);
      setNextCursor(page.next_cursor);
    } catch (err) {
      setError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function signOut() {
    try {
      await logout();
    } catch {
      // clear locally either way
    }
    clearAccessToken();
    router.push("/");
  }

  if (!user && !error) {
    return <main className="flex min-h-screen items-center justify-center text-muted-foreground">Loading…</main>;
  }

  // "Curated for you" has no recommendation engine behind it yet: featured works for now.
  const curated = [...(featured?.sale ?? []), ...(featured?.auction ?? []), ...(featured?.display ?? [])];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <HomeHeader user={user} onSearch={search} onSignOut={signOut} />
      {error && (
        <p role="alert" className="mx-auto max-w-7xl px-6 pt-6 text-destructive">
          {error}
        </p>
      )}

      {/* Logo beside the VR gallery (the one dark panel on the site), on the page's content grid. */}
      <section className="mx-auto grid max-w-7xl items-center gap-6 px-6 pt-6 lg:grid-cols-3 lg:gap-8 lg:pt-8">
        <h1 className="flex justify-center">
          <Logo className="h-24 sm:h-28 lg:h-auto lg:w-7/8" sizes="(min-width: 1024px) 340px, 262px" />
        </h1>
        <div className="min-w-0 rounded-2xl bg-neutral-950 p-4 text-white sm:p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className="text-lg font-medium">VR Gallery</h2>
              <p className="text-sm text-white/75">Join the exhibition &amp; showcase your art.</p>
            </div>
            <div className="grid w-full auto-cols-fr grid-flow-col gap-2 sm:flex sm:w-auto">
              <GatedAction
                className={`${pill} whitespace-nowrap bg-white font-medium text-brand`}
                onAllowed={() => router.push("/gallery")}
              >
                Enter the gallery
              </GatedAction>
              {isArtist && (
                <GatedAction
                  className={`${pill} whitespace-nowrap border border-white/70`}
                  onAllowed={() => setHeroNote("Artwork submission is coming soon.")}
                >
                  Submit Artwork
                </GatedAction>
              )}
            </div>
          </div>
          {heroNote && (
            <p role="status" className="mt-2 text-xs text-white/80">
              {heroNote}
            </p>
          )}
          <div className="mt-4">
            <GalleryWall works={wall} />
          </div>
        </div>
      </section>

      <Section title={query ? `Results for “${query}”` : "Artworks"}>
        <Tabs tabs={["Newest", "Recently Viewed", "Wishlists Preview"]} active="Newest" />
        {artworks.length ? (
          <Rail label="Artworks">
            {artworks.map((a) => (
              <RailCard key={a.id} artwork={a} />
            ))}
          </Rail>
        ) : (
          <p className="text-muted-foreground">{query ? "No artworks match your search." : "Nothing here yet."}</p>
        )}
        {nextCursor && (
          <div className="mt-6 text-center">
            <button type="button" onClick={loadMore} disabled={loadingMore} className={`${pill} bg-primary text-primary-foreground`}>
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          </div>
        )}
      </Section>

      {curated.length > 0 && !query && (
        <Section title="Curated for you">
          <Rail label="Curated for you">
            {curated.map((a) => (
              <RailCard key={a.id} artwork={a} />
            ))}
          </Rail>
        </Section>
      )}

      <Section title="Auctions">
        <Tabs tabs={["Live", "Upcoming", "Past"]} active="Live" />
        <ComingSoon>Live auctions and bidding are coming soon.</ComingSoon>
      </Section>

      <Section title="Art Exhibitions">
        <ComingSoon>Exhibitions are coming soon.</ComingSoon>
      </Section>

      <Section
        title="Explore Artists"
        action={
          <Link href="/artists" className="text-sm font-medium">
            View All →
          </Link>
        }
      >
        {artists.length ? (
          <Rail label="Artists">
            {artists.map((a) => (
              <ArtistTile key={a.slug} artist={a} />
            ))}
          </Rail>
        ) : (
          <p className="text-muted-foreground">No artists to show yet.</p>
        )}
      </Section>

      <Section title="Testimonials">
        <ComingSoon>Collector and artist stories are coming soon.</ComingSoon>
      </Section>

      <HomeFooter />
    </div>
  );
}
