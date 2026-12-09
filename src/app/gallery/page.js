"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import VrGallery from "@/components/VrGallery";
import { initSession } from "@/lib/auth-api";
import { loginPath } from "@/lib/redirect";

// Logged-in only, as designed: logged-out visitors see the preview on the landing page and are
// sent to log in. Note this is a UI gate, not access control: the provider URL is public.
export default function GalleryPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const token = await initSession();
      if (!live) return;
      if (!token) router.replace(loginPath("/gallery"));
      else setReady(true);
    })();
    return () => {
      live = false;
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href="/home" className="text-muted-foreground">
            ← Home
          </Link>
        }
      />
      <main className="mx-auto max-w-7xl px-6 py-8">
        <h1 className="mb-6 text-3xl font-semibold tracking-tight md:text-4xl">VR Gallery</h1>
        {ready ? (
          <VrGallery />
        ) : (
          <p className="text-muted-foreground">Loading…</p>
        )}
      </main>
    </div>
  );
}
