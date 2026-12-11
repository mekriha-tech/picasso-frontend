"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RailCard } from "@/components/home/Rails";
import SiteHeader from "@/components/home/SiteHeader";
import useOrderList, { LoadMore } from "@/components/orders/useOrderList";
import { loadCurrentUser } from "@/lib/auth-api";
import { loginPath } from "@/lib/redirect";
import { listWishlist } from "@/lib/wishlist-api";

// The signed-in user's saved works, newest added first, as the API returns them.
export default function WishlistPage() {
  const router = useRouter();
  const [known, setKnown] = useState(false);
  const list = useOrderList(listWishlist, known); // a cursor-paged list loader, not only orders
  const [removed, setRemoved] = useState(() => new Set()); // un-hearted here
  const works = list.orders.filter((w) => !removed.has(w.id));

  useEffect(() => {
    let live = true;
    loadCurrentUser()
      .then((user) => {
        if (!live) return;
        if (user) setKnown(true);
        else router.replace(loginPath("/wishlist"));
      })
      .catch(() => live && setKnown(true)); // can't tell: let the API answer
    return () => {
      live = false;
    };
  }, [router]);

  function heartChanged(artwork, on) {
    if (!on) setRemoved((ids) => new Set(ids).add(artwork.id));
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href="/home" className="flex min-h-11 items-center text-muted-foreground">
            ← Home
          </Link>
        }
      />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">My wishlist</h1>
        {list.step === "loading" && (
          <p role="status" className="mt-6 text-muted-foreground">
            Loading…
          </p>
        )}
        {list.step === "error" && (
          <p role="alert" className="mt-6 text-destructive">
            {list.message}
          </p>
        )}
        {list.step === "ok" && (
          <>
            {works.length === 0 ? (
              // With more pages left, "empty" would be untrue: only Load more is shown.
              !list.cursor && (
                <p className="mt-6 text-muted-foreground">
                  Your wishlist is empty. Tap the heart on an artwork to save it here.{" "}
                  <Link href="/home" className="underline">
                    Browse the gallery
                  </Link>
                </p>
              )
            ) : (
              <ul className="mt-6 grid grid-cols-1 gap-x-4 gap-y-8 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {works.map((a) => (
                  <li key={a.id}>
                    <RailCard artwork={{ ...a, in_wishlist: true }} onWishlistChange={heartChanged} className="w-full" />
                  </li>
                ))}
              </ul>
            )}
            <LoadMore list={list} />
          </>
        )}
      </main>
    </div>
  );
}
