"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CheckoutFlow from "@/components/checkout/CheckoutFlow";
import SiteHeader from "@/components/home/SiteHeader";
import { isOwnArtwork } from "@/lib/artist-self";
import { loadCurrentUser } from "@/lib/auth-api";
import { unavailableLabel } from "@/lib/availability";
import { getArtwork } from "@/lib/catalogue-api";
import { loginPath } from "@/lib/redirect";

function Message({ title, children }) {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
      <div className="mt-3 text-muted-foreground">{children}</div>
    </div>
  );
}

// Logged-in only; logged-out visitors are sent to log in and brought back here.
export default function CheckoutPage() {
  const { slug } = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState({ step: "loading" }); // loading | ready | own | unavailable | notfound | error

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const user = await loadCurrentUser();
        if (!live) return;
        if (!user) return router.replace(loginPath(pathname));
        const artwork = await getArtwork(slug);
        if (!live) return;
        // Cannot tell: go on; the backend refuses buying your own work.
        const own = await isOwnArtwork(user, artwork).catch(() => false);
        if (!live) return;
        if (own) return setState({ step: "own" });
        // Reserved by this buyer (an open order) is theirs to complete.
        const mine = artwork.reserved_by_me === true;
        const buyable = artwork.listing_type === "sale" && (mine || !unavailableLabel(artwork)) && artwork.price;
        setState(buyable ? { step: "ready", artwork, user } : { step: "unavailable", artwork });
      } catch (err) {
        if (live) setState({ step: err?.status === 404 ? "notfound" : "error" });
      }
    })();
    return () => {
      live = false;
    };
  }, [slug, pathname, router]);

  let body;
  if (state.step === "loading") body = <Message title="Loading…" />;
  else if (state.step === "notfound") body = <Message title="Artwork not found" />;
  else if (state.step === "error") body = <Message title="Something went wrong">Please try again in a moment.</Message>;
  else if (state.step === "own") {
    body = (
      <Message title="Own Artwork">
        <p>This is your own work, so it can’t be bought from your account.</p>
        <Link href={`/artworks/${encodeURIComponent(slug)}`} className="mt-6 inline-flex min-h-11 items-center underline">
          Back to the artwork
        </Link>
      </Message>
    );
  } else if (state.step === "unavailable") {
    const why = unavailableLabel(state.artwork);
    body = (
      <Message title={why === "Reserved" ? "This artwork is reserved" : why === "Sold" ? "This artwork has been sold" : "This artwork is not for sale"}>
        <p>
          {why === "Reserved"
            ? "Someone is buying it right now. If they don’t complete the payment it becomes available again, so please try again later. If it’s your order, you’ll find it under My orders."
            : "It can’t be bought at the moment."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-x-6">
          <Link href={`/artworks/${encodeURIComponent(slug)}`} className="inline-flex min-h-11 items-center underline">
            Back to the artwork
          </Link>
          <Link href="/orders" className="inline-flex min-h-11 items-center underline">
            My orders
          </Link>
        </div>
      </Message>
    );
  } else body = <CheckoutFlow artwork={state.artwork} user={state.user} />;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href={`/artworks/${encodeURIComponent(slug)}`} className="flex min-h-11 items-center text-muted-foreground">
            ← Back
          </Link>
        }
      />
      {body}
    </div>
  );
}
