"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import VrGallery from "@/components/VrGallery";
import { initSession } from "@/lib/auth-api";
import { getExhibition, listExhibitions } from "@/lib/exhibitions-api";
import { loginPath } from "@/lib/redirect";
import GalleryContent, { GalleryList, galleryPath } from "./GalleryContent";

const NEXT = `next=${encodeURIComponent("/gallery")}`;

// The first gallery is open to everyone, the others need a login (owner decision, frontend#91).
// `initial` is what the server rendered for a guest; the browser re-reads it with the visitor's
// token. Visitors who never logged in cause no auth requests.
export default function GalleryView({ initial = { items: [], detail: null } }) {
  const [signedIn, setSignedIn] = useState(null); // null until known, so members see no login prompt
  const [items, setItems] = useState(initial.items);
  const [chosen, setChosen] = useState(null); // a gallery's slug; none = the first
  const [detail, setDetail] = useState(initial.detail);
  const [failed, setFailed] = useState(null); // the slug that could not be opened
  const [listed, setListed] = useState(false);

  useEffect(() => {
    let live = true;
    initSession().then((token) => live && setSignedIn(Boolean(token)));
    listExhibitions()
      .then((list) => {
        if (!live) return;
        setItems(list?.items ?? []);
        setChosen((slug) => slug ?? new URLSearchParams(window.location.search).get("g"));
      })
      .catch(() => {
        // Keep what the server rendered (or the built-in gallery).
      })
      .finally(() => live && setListed(true));
    return () => {
      live = false;
    };
  }, []);

  const selected = items.find((g) => g.slug === chosen) ?? items[0];
  const slug = selected && !selected.locked ? selected.slug : null;

  useEffect(() => {
    if (!slug || !listed) return undefined;
    let live = true;
    getExhibition(slug)
      .then((data) => live && setDetail(data))
      .catch(() => live && setFailed(slug));
    return () => {
      live = false;
    };
  }, [slug, listed]);

  function enter(next) {
    setChosen(next);
    setFailed(null);
    window.history.replaceState(null, "", galleryPath(next));
    window.scrollTo?.({ top: 0 });
  }

  const guest = signedIn === false;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href={signedIn ? "/home" : "/"} className="text-muted-foreground">
            ← Home
          </Link>
        }
        guest={
          <>
            <Link href={loginPath("/gallery")}>Log in</Link>
            <Link href={`/signup?${NEXT}`} className="rounded-full bg-primary px-4 py-2 text-primary-foreground">
              Sign up
            </Link>
          </>
        }
      />
      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* The login prompt sits above the gallery, so guests see it without scrolling. */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">VR Gallery</h1>
          {guest && (
            <Link
              href={loginPath("/gallery")}
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
            >
              Log in to discover more
            </Link>
          )}
        </div>
        {selected ? (
          <>
            <h2 className="mb-1 text-xl font-medium">{selected.title}</h2>
            {selected.description && <p className="mb-4 max-w-2xl text-muted-foreground">{selected.description}</p>}
            <GalleryContent
              gallery={selected}
              detail={detail?.slug === selected.slug ? detail : null}
              failed={failed === selected.slug}
              guest={guest}
            />
            <GalleryList galleries={items.filter((g) => g !== selected)} guest={guest} onEnter={enter} />
          </>
        ) : (
          // No published gallery yet: the built-in one.
          <VrGallery loginHref={guest ? loginPath("/gallery") : null} />
        )}
      </main>
    </div>
  );
}
