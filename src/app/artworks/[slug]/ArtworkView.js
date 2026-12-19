"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ArtImage from "@/components/ArtImage";
import ArtworkViewer from "@/components/ArtworkViewer";
import HoverZoom from "@/components/HoverZoom";
import CertificateBadge from "@/components/CertificateBadge";
import MasterBadge from "@/components/MasterBadge";
import { CurrencyChoice, Estimate, useRegion } from "@/components/Price";
import WishlistButton from "@/components/WishlistButton";
import SiteHeader from "@/components/home/SiteHeader";
import { getAccessToken, hasSessionHint, initSession, loadCurrentUser } from "@/lib/auth-api";
import { unavailableLabel } from "@/lib/availability";
import { isOwnArtwork } from "@/lib/artist-self";
import { getArtwork } from "@/lib/catalogue-api";
import { formatINR } from "@/lib/format";
import { loginPath } from "@/lib/redirect";

const BADGES = { auction: "On display", sale: "For sale", display: "On display", sold: "Sold" };
const pill = "rounded-full px-5 py-2.5 text-sm";

function Detail({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{value}</dd>
    </div>
  );
}

function Message({ title, children }) {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
      <div className="mt-3 text-muted-foreground">{children}</div>
    </div>
  );
}

// `initial` is the work the server already rendered for logged-out visitors (so crawlers see it);
// `initialState` is "ok", "login" (outside the public preview) or "loading" (the server could not
// reach the API). The browser then re-reads it with the visitor's token for the full, personal view.
export default function ArtworkView({ initial = null, initialState = "loading" }) {
  const { slug } = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const region = useRegion();
  const [artwork, setArtwork] = useState(initial);
  const [state, setState] = useState(initial ? "ok" : initialState); // loading | ok | login | notfound | error
  const [active, setActive] = useState(0);
  const [zooming, setZooming] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [own, setOwn] = useState(false); // false | "checking" (a signed-in artist) | true

  useEffect(() => {
    let live = true;
    // A logged-in visitor may be allowed to see what the server showed as "log in": do not flash it.
    (async () => {
      if (initialState === "login" && hasSessionHint()) setState("loading");
      try {
        const data = await getArtwork(slug);
        if (!live) return;
        setLoggedIn(!!getAccessToken());
        setArtwork(data);
        setState("ok");
      } catch (err) {
        if (!live) return;
        if (err.status === 404) setState("notfound");
        else if (err.status === 401) setState("login");
        else setState("error");
      }
    })();
    return () => {
      live = false;
    };
  }, [slug, initialState]);

  // An artist must not be offered their own work. Visitors and collectors cost no extra request.
  const artistSlug = artwork?.artist?.slug;
  useEffect(() => {
    if (!artistSlug || !hasSessionHint()) return undefined;
    let live = true;
    loadCurrentUser()
      .then(async (user) => {
        if (!live || !user?.artist_profile_id) return;
        setOwn("checking");
        const mine = await isOwnArtwork(user, { artist: { slug: artistSlug } });
        if (live) setOwn(mine);
      })
      // Cannot tell: show Buy. The backend refuses buying your own work anyway.
      .catch(() => live && setOwn(false));
    return () => {
      live = false;
    };
  }, [artistSlug]);

  async function buy(artworkSlug) {
    const checkout = `/artworks/${encodeURIComponent(artworkSlug)}/checkout`;
    if (!(await initSession())) router.push(loginPath(checkout));
    else router.push(checkout);
  }

  let body;
  if (state === "loading") {
    body = <Message title="Loading…" />;
  } else if (state === "notfound") {
    body = (
      <Message title="Artwork not found">
        <Link href="/" className="underline">
          Back to the gallery
        </Link>
      </Message>
    );
  } else if (state === "login") {
    body = (
      <Message title="Log in to see more of the gallery">
        <p>This work is outside the public preview.</p>
        <Link
          href={loginPath(pathname)}
          className={`${pill} mt-6 inline-block bg-primary text-primary-foreground`}
        >
          Log in
        </Link>
      </Message>
    );
  } else if (state === "error") {
    body = <Message title="Something went wrong">Please try again in a moment.</Message>;
  } else {
    const a = artwork;
    const images = a.images?.length
      ? [...a.images].sort((x, y) => x.sort_order - y.sort_order)
      : [{ url: a.primary_image_url, alt_text: a.title }];
    const shownIndex = Math.min(active, images.length - 1);
    const current = images[shownIndex];
    const photos = images.filter((img) => img.url).map((img) => ({ url: img.url, alt: img.alt_text || a.title }));
    const price = formatINR(a.price ?? a.sold_price);
    const unavailable = unavailableLabel(a); // "Sold", "Reserved" or null
    const meta = [a.medium, a.year, a.category].filter(Boolean);
    const size =
      a.dimensions ?? (a.width_cm && a.height_cm ? `${a.width_cm} × ${a.height_cm} cm` : null);

    // Checkout delivers to India only, so a visitor who seems to be elsewhere is offered an enquiry
    // first. The guess can be wrong, so Buy stays one tap away.
    const askFirst = region && !region.india && !a.reserved_by_me;

    body = (
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-10 md:grid-cols-[3fr_2fr]">
        <div>
          <HoverZoom src={current.url}>
          <div className="flex justify-center bg-muted">
            {current.url ? (
              <button
                type="button"
                onClick={() => setZooming(true)}
                aria-label={`View ${a.title} full screen and zoom`}
                className="group relative flex w-full cursor-zoom-in justify-center"
              >
                <ArtImage
                  src={current.url}
                  alt={current.alt_text || a.title}
                  eager
                  className="h-auto max-h-[75vh] w-auto max-w-full object-contain"
                  fallbackClassName="h-80 w-full"
                />
                <span aria-hidden="true" className="absolute bottom-3 right-3 rounded-full bg-neutral-950/70 px-3 py-1.5 text-xs text-white">
                  Zoom ⤢
                </span>
              </button>
            ) : (
              <ArtImage src={null} alt={a.title} fallbackClassName="h-80 w-full" />
            )}
          </div>
          </HoverZoom>
          {a.artist?.display_name && <p className="mt-2 text-xs text-muted-foreground">© {a.artist.display_name}</p>}
          {zooming && photos.length > 0 && (
            <ArtworkViewer
              images={photos}
              index={Math.max(0, photos.findIndex((p) => p.url === current.url))}
              title={a.title}
              onIndexChange={(i) => setActive(images.findIndex((img) => img.url === photos[i].url))}
              onClose={() => setZooming(false)}
            />
          )}
          {images.length > 1 && (
            <ul className="mt-3 flex gap-3">
              {images.map((img, i) => (
                <li key={img.url}>
                  <button
                    type="button"
                    onClick={() => setActive(i)}
                    aria-label={`Show image ${i + 1}`}
                    aria-current={i === active}
                    className={`block h-16 w-16 overflow-hidden bg-muted ${
                      i === active ? "ring-2 ring-foreground" : "opacity-70"
                    }`}
                  >
                    <ArtImage src={img.url} alt="" className="h-full w-full object-contain" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {unavailable ?? BADGES[a.badge] ?? a.badge}
          </p>
          <h1 className="mt-2 text-3xl font-medium tracking-tight">{a.title}</h1>
          <p className="mt-1 text-muted-foreground">
            by{" "}
            <Link href={`/artists/${a.artist?.slug}`} className="underline">
              {a.artist?.display_name}
            </Link>
            {meta.length > 0 && <> · {meta.join(" · ")}</>}
          </p>
          <MasterBadge of={a} className="mt-1" />

          {price && (
            <div className="mt-6">
              <p className="text-2xl text-foreground">
                {price} <Estimate amount={a.price ?? a.sold_price} className="text-base text-muted-foreground" />
              </p>
              <CurrencyChoice />
            </div>
          )}
          {a.listing_type === "sale" && unavailable !== "Sold" && <CertificateBadge className="mt-3" />}

          {a.description && (
            <p className="mt-6 whitespace-pre-line text-sm leading-relaxed text-foreground">
              {a.description}
            </p>
          )}

          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-6">
            <Detail label="Medium" value={a.medium} />
            <Detail label="Year" value={a.year} />
            <Detail label="Size" value={size} />
            <Detail label="Category" value={a.category} />
          </dl>

          {/* Buying: logged-out visitors log in first and come back to the checkout. */}
          {a.listing_type === "sale" && (!unavailable || a.reserved_by_me) && own === true && (
            <p className="mt-8 flex h-14 w-full items-center justify-center rounded-full border border-border-strong bg-muted text-base font-semibold text-muted-foreground">
              Own Artwork
            </p>
          )}
          {a.listing_type === "sale" && (!unavailable || a.reserved_by_me) && own !== true && askFirst && (
            <div className="mt-8">
              <Link
                href={`/artworks/${encodeURIComponent(a.slug)}/quote`}
                className="flex h-14 w-full items-center justify-center rounded-full bg-primary px-4 text-center text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                Request a shipping quote
              </Link>
              <p className="mt-2 text-sm text-muted-foreground">
                Outside India, shipping is quoted for each order. Asking costs nothing.
              </p>
              <button
                type="button"
                disabled={own === "checking"}
                onClick={() => buy(a.slug)}
                className="min-h-11 text-left text-sm underline underline-offset-2 disabled:opacity-60"
              >
                Shipping to an address in India? Buy now
              </button>
            </div>
          )}
          {a.listing_type === "sale" && (!unavailable || a.reserved_by_me) && own !== true && !askFirst && (
            <div className="mt-8">
              <button
                type="button"
                disabled={own === "checking"}
                onClick={() => buy(a.slug)}
                className="h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {a.reserved_by_me ? "Complete your payment" : "Buy now"}
              </button>
              <p className="mt-2 text-sm text-muted-foreground">
                {a.reserved_by_me
                  ? "This artwork is held for you while your payment window is open."
                  : "Shipping within India included."}
              </p>
            </div>
          )}
          {a.listing_type === "sale" && unavailable === "Sold" && (
            <p className="mt-8 text-muted-foreground">This artwork has been sold.</p>
          )}
          {a.listing_type === "sale" && unavailable === "Reserved" && !a.reserved_by_me && (
            <div className="mt-8 rounded-lg border border-border p-4 text-sm">
              <p className="text-muted-foreground">
                Someone is buying this artwork right now. If they don’t complete the payment it becomes available
                again, so please try again later. If it’s your order, you’ll find it under{" "}
                <Link href="/orders" className="underline">
                  My orders
                </Link>
                .
              </p>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-start gap-3">
            <WishlistButton artwork={a} variant="pill" />
            <Link href="/gallery" className={`${pill} border border-border-strong`}>
              View in VR gallery
            </Link>
            {/* The questions page sends a signed-out visitor to log in and back. */}
            <Link href={`/questions?artwork=${encodeURIComponent(a.slug)}`} className={`${pill} border border-border-strong`}>
              Ask about this artwork
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href={loggedIn ? "/home" : "/"} className="text-muted-foreground">
            ← Gallery
          </Link>
        }
      />
      {body}
    </div>
  );
}
