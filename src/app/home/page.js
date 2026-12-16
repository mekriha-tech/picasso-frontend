"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import GatedAction from "@/components/GatedAction";
import Logo from "@/components/Logo";
import GalleryWall from "@/components/home/GalleryWall";
import HomeHeader from "@/components/home/HomeHeader";
import ArtistTiers from "@/components/home/ArtistTiers";
import { ComingSoon, Galleries, HomeFooter, Rail, RailCard, Section, Tabs } from "@/components/home/Rails";
import { clearAccessToken, getMe, initSession, logout } from "@/lib/auth-api";
import { getFeatured, listArtworks } from "@/lib/catalogue-api";
import { listExhibitions } from "@/lib/exhibitions-api";
import { loginPath } from "@/lib/redirect";
import { EMERGING, TIERS, UNDER_PRICE } from "@/lib/tier";
import { listWishlist } from "@/lib/wishlist-api";
import useFreshUser from "@/lib/useFreshUser";

const pill = "rounded-full px-4 py-2 text-sm sm:px-5";

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  useFreshUser(setUser, Boolean(user));
  const [featured, setFeatured] = useState(null);
  const [artworks, setArtworks] = useState([]);
  const [wall, setWall] = useState([]); // the hero paintings: unaffected by search
  const [galleries, setGalleries] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState(""); // "" | master | emerging
  const [under, setUnder] = useState(false); // "Under ₹25,000": only offered on the Emerging view
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("Newest"); // Newest | Wishlist
  const [wishlist, setWishlist] = useState(null); // null until the tab is first opened
  const [wishNext, setWishNext] = useState(null);
  const [wishError, setWishError] = useState("");
  const [wishLoading, setWishLoading] = useState(false);
  const [hearts, setHearts] = useState({}); // hearts changed on this page: id -> on, so every card agrees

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
        const [feat, list, galleryList] = await Promise.all([
          getFeatured(),
          listArtworks({ limit: 12 }),
          listExhibitions().catch(() => ({ items: [] })),
        ]);
        if (!active) return;
        setUser(me);
        setFeatured(feat);
        setArtworks(list.items);
        setWall([...(feat.sale ?? []), ...(feat.auction ?? []), ...(feat.display ?? []), ...list.items]);
        setNextCursor(list.next_cursor);
        setGalleries(galleryList?.items ?? []);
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

  const filters = (tier, underOn) => ({ tier, max_price: tier === EMERGING && underOn ? UNDER_PRICE : undefined });

  async function search(q, tier = tierFilter, underOn = under) {
    setQuery(q);
    setTab("Newest");
    setError("");
    try {
      const page = await listArtworks({ limit: 12, q, ...filters(tier, underOn) });
      setArtworks(page.items);
      setNextCursor(page.next_cursor);
    } catch (err) {
      setError(err?.message ?? "Something went wrong. Please try again.");
    }
  }

  async function loadMore() {
    setLoadingMore(true);
    try {
      const page = await listArtworks({ limit: 12, cursor: nextCursor, q: query, ...filters(tierFilter, under) });
      setArtworks((prev) => [...prev, ...page.items]);
      setNextCursor(page.next_cursor);
    } catch (err) {
      setError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function openTab(next) {
    setTab(next);
    if (next !== "Wishlist") return;
    setWishError("");
    setWishLoading(true);
    try {
      const page = await listWishlist({ limit: 12 });
      setWishlist(page.items);
      setWishNext(page.next_cursor);
    } catch (err) {
      setWishError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setWishLoading(false);
    }
  }

  async function moreWishlist() {
    setWishLoading(true);
    try {
      const page = await listWishlist({ limit: 12, cursor: wishNext });
      setWishlist((prev) => [...prev, ...page.items]);
      setWishNext(page.next_cursor);
    } catch (err) {
      setWishError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setWishLoading(false);
    }
  }

  // A heart changed on a card: keep the other cards for the same work in step, and drop an
  // un-hearted work from the wishlist tab.
  function heartChanged(artwork, on) {
    setHearts((h) => ({ ...h, [artwork.id]: on }));
    if (!on) setWishlist((list) => list && list.filter((w) => w.id !== artwork.id));
  }
  const withHeart = (a) => (a.id in hearts ? { ...a, in_wishlist: hearts[a.id] } : a);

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
              <p className="text-sm text-white/75">Walk through the exhibition.</p>
            </div>
            <div className="grid w-full auto-cols-fr grid-flow-col gap-2 sm:flex sm:w-auto">
              <GatedAction
                className={`${pill} whitespace-nowrap bg-white font-medium text-brand`}
                onAllowed={() => router.push("/gallery")}
              >
                Enter the gallery
              </GatedAction>
              {/* Artists only. Others find "Request for Artist profile" in the footer. */}
              {isArtist && (
                <Link href="/studio/artworks/new" className={`${pill} whitespace-nowrap border border-white/70 text-center`}>
                  Submit Artwork
                </Link>
              )}
            </div>
          </div>
          <div className="mt-4">
            <GalleryWall works={wall} />
          </div>
        </div>
      </section>

      <Section title={query ? `Results for “${query}”` : "Artworks"}>
        <Tabs tabs={["Newest", "Wishlist"]} active={tab} onChange={openTab} />
        {tab === "Newest" && (
          <div role="group" aria-label="Artists" className="mb-6 flex flex-wrap gap-2 text-sm">
            {[{ value: "", label: "All" }, ...TIERS].map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={tierFilter === t.value}
                onClick={() => {
                  setTierFilter(t.value);
                  setUnder(false);
                  search(query, t.value, false);
                }}
                className={`min-h-11 rounded-full border px-4 ${tierFilter === t.value ? "border-foreground font-medium" : "border-border text-muted-foreground"}`}
              >
                {t.label}
              </button>
            ))}
            {tierFilter === EMERGING && (
              <button
                type="button"
                aria-pressed={under}
                onClick={() => {
                  setUnder(!under);
                  search(query, tierFilter, !under);
                }}
                className={`min-h-11 rounded-full border px-4 ${under ? "border-foreground font-medium" : "border-border text-muted-foreground"}`}
              >
                Under ₹25,000
              </button>
            )}
          </div>
        )}
        {tab === "Wishlist" ? (
          <>
            {wishError && (
              <p role="alert" className="mb-3 text-sm text-destructive">
                {wishError}
              </p>
            )}
            {wishlist === null ? (
              !wishError && <p className="text-muted-foreground">Loading…</p>
            ) : wishlist.length ? (
              <Rail label="Wishlist">
                {wishlist.map((a) => (
                  <RailCard key={a.id} artwork={{ ...a, in_wishlist: true }} onWishlistChange={heartChanged} />
                ))}
              </Rail>
            ) : (
              <p className="text-muted-foreground">
                Your wishlist is empty. Tap the heart on an artwork to save it here.
              </p>
            )}
            {wishNext && (
              <div className="mt-6 text-center">
                <button type="button" onClick={moreWishlist} disabled={wishLoading} className={`${pill} bg-primary text-primary-foreground`}>
                  {wishLoading ? "Loading…" : "Load more"}
                </button>
              </div>
            )}
          </>
        ) : artworks.length ? (
          <Rail label="Artworks">
            {artworks.map((a) => (
              <RailCard key={a.id} artwork={withHeart(a)} onWishlistChange={heartChanged} />
            ))}
          </Rail>
        ) : (
          <p className="text-muted-foreground">{query ? "No artworks match your search." : "Nothing here yet."}</p>
        )}
        {tab === "Newest" && nextCursor && (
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
              <RailCard key={a.id} artwork={withHeart(a)} onWishlistChange={heartChanged} />
            ))}
          </Rail>
        </Section>
      )}

      <Section title="Art Exhibitions">
        <Galleries galleries={galleries} />
      </Section>

      <ArtistTiers />
      <p className="mx-auto max-w-7xl px-6 text-sm">
        <Link href="/artists" className="inline-flex min-h-11 items-center font-medium">
          All artists →
        </Link>
      </p>

      <Section title="Testimonials">
        <ComingSoon>Collector and artist stories are coming soon.</ComingSoon>
      </Section>

      <HomeFooter />
    </div>
  );
}
