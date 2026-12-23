"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ProtectionNotice from "@/components/ProtectionNotice";
import ArtworkForm from "@/components/studio/ArtworkForm";
import PendingPhotos from "@/components/studio/PendingPhotos";
import { errorMessage } from "@/lib/errors";
import { rememberFailedUploads } from "@/lib/pending-uploads";
import { uploadMyImage } from "@/lib/studio-api";

export default function NewArtworkPage() {
  const router = useRouter();
  const [photos, setPhotos] = useState([]); // [{ key, file, url }]
  const [progress, setProgress] = useState(null); // "Uploading photo 2 of 3"

  // Runs once the draft exists. Photos go up one after another so the first is the main photo.
  // A photo that fails never loses the draft or makes a second one: we carry on, then open the
  // draft's edit page, which offers a retry for just the failed files.
  async function onSaved(artwork) {
    const failed = [];
    for (let i = 0; i < photos.length; i += 1) {
      const { file } = photos[i];
      setProgress(`Uploading photo ${i + 1} of ${photos.length}`);
      try {
        await uploadMyImage(artwork.id, file);
      } catch (err) {
        failed.push({ file, name: file.name, error: errorMessage(err, "Upload failed. Please try again.") });
      }
    }
    setProgress(null);
    rememberFailedUploads(artwork.id, failed);
    router.push(`/studio/artworks/${artwork.id}`);
  }

  return (
    <div className="space-y-5 rounded-2xl bg-card p-5 sm:p-8">
      <Link href="/studio/artworks" className="text-sm text-muted-foreground underline">
        ← My artworks
      </Link>
      <div>
        <h1 className="text-2xl font-medium tracking-tight">New artwork</h1>
        <p className="mt-1 text-muted-foreground">Add the details and your photos, then save the draft.</p>
      </div>
      <ProtectionNotice />
      <PendingPhotos photos={photos} onChange={setPhotos} disabled={progress !== null} />
      <hr className="border-border" />
      <ArtworkForm onSaved={onSaved} busyLabel={progress} />
    </div>
  );
}
