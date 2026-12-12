"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import VrGallery from "@/components/VrGallery";
import { initSession } from "@/lib/auth-api";
import { loginPath } from "@/lib/redirect";

const NEXT = `next=${encodeURIComponent("/gallery")}`;

// The first gallery is open to everyone (owner decision, frontend#91). More galleries will need a
// login, so guests are told so. Visitors who never logged in cause no auth requests.
export default function GalleryView() {
  const [signedIn, setSignedIn] = useState(null); // null until known, so members see no login prompt

  useEffect(() => {
    let live = true;
    initSession().then((token) => live && setSignedIn(Boolean(token)));
    return () => {
      live = false;
    };
  }, []);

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
        <h1 className="mb-6 text-3xl font-semibold tracking-tight md:text-4xl">VR Gallery</h1>
        <VrGallery />
        {signedIn === false && (
          <p className="mt-8">
            <Link
              href={loginPath("/gallery")}
              className="inline-flex min-h-11 items-center rounded-full border border-border-strong px-6 text-sm font-medium"
            >
              Log in to explore more galleries
            </Link>
          </p>
        )}
      </main>
    </div>
  );
}
