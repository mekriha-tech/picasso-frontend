"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import ArtworkForm from "@/components/studio/ArtworkForm";

export default function NewArtworkPage() {
  const router = useRouter();
  return (
    <div className="space-y-5 rounded-2xl bg-card p-5 sm:p-8">
      <Link href="/studio/artworks" className="text-sm text-muted-foreground underline">
        ← My artworks
      </Link>
      <div>
        <h1 className="text-2xl font-medium tracking-tight">New artwork</h1>
        <p className="mt-1 text-muted-foreground">Save a draft first, then add photos and publish.</p>
      </div>
      <ArtworkForm onSaved={(a) => router.push(`/studio/artworks/${a.id}`)} />
    </div>
  );
}
