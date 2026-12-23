"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import ArtworkForm from "@/components/studio/ArtworkForm";
import DeleteArtwork from "@/components/studio/DeleteArtwork";
import ImageManager from "@/components/studio/ImageManager";
import PublishPanel from "@/components/studio/PublishPanel";
import { isRemoved, permissions } from "@/lib/artwork-status";
import { errorMessage } from "@/lib/errors";
import ProtectionNotice from "@/components/ProtectionNotice";
import { forgetFailedUploads, peekFailedUploads } from "@/lib/pending-uploads";
import { getMyArtwork, getStudioOverview, listMyImages } from "@/lib/studio-api";

function NotFound() {
  return (
    <div className="rounded-2xl bg-card p-8 text-center">
      <h1 className="text-2xl font-medium tracking-tight">Artwork not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been deleted, or it isn&apos;t one of yours.</p>
      <Link href="/studio/artworks" className="mt-5 inline-block underline">
        Back to my artworks
      </Link>
    </div>
  );
}

function EditArtwork({ id }) {
  const router = useRouter();
  const [artwork, setArtwork] = useState(null);
  const [images, setImages] = useState([]);
  const [state, setState] = useState({ status: "loading", error: null }); // loading | ok | notfound | error
  const [dirty, setDirty] = useState(false);
  // Photos that did not upload when this draft was created (kept in memory by the Add page).
  const [failedUploads] = useState(() => peekFailedUploads(id));
  useEffect(() => () => forgetFailedUploads(id), [id]);
  // Has the artist accepted the licence? undefined until known (the box stays hidden if the call fails).
  const [licenceAccepted, setLicenceAccepted] = useState(undefined);

  useEffect(() => {
    let live = true;
    // The artwork first: a foreign or unknown id answers 404 and nothing else is requested.
    getMyArtwork(id)
      .then(async (a) => {
        const photos = await listMyImages(id);
        if (!live) return;
        setArtwork(a);
        setImages(photos);
        setState({ status: "ok", error: null });
      })
      .catch((err) => {
        if (!live) return;
        // 422: a malformed id in the URL is just as much "not found".
        setState({ status: err?.status === 404 || err?.status === 422 ? "notfound" : "error", error: errorMessage(err) });
      });
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    let live = true;
    getStudioOverview()
      .then((o) => live && setLicenceAccepted(o.licence_accepted === false ? false : true))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const onDirtyChange = useCallback((value) => setDirty(value), []);

  if (state.status === "loading") {
    return (
      <p role="status" className="text-muted-foreground">
        Loading artwork…
      </p>
    );
  }
  if (state.status === "notfound") return <NotFound />;
  if (state.status === "error") {
    return (
      <p role="alert" className="text-destructive">
        {state.error}
      </p>
    );
  }

  const merge = (next) => setArtwork((prev) => ({ ...prev, ...next }));

  if (isRemoved(artwork)) {
    return (
      <div className="rounded-2xl bg-card p-8 text-center">
        <h1 className="break-words text-2xl font-medium tracking-tight">{artwork.title}</h1>
        <p className="mt-2 text-muted-foreground">This artwork has been removed and can&apos;t be changed.</p>
        <Link href="/studio/artworks" className="mt-5 inline-block underline">
          Back to my artworks
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <Link href="/studio/artworks" className="text-sm text-muted-foreground underline">
          ← My artworks
        </Link>
        <h1 className="mt-2 break-words text-2xl font-medium tracking-tight">{artwork.title || "Untitled"}</h1>
      </div>
      {failedUploads.length > 0 && (
        <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm">
          Your draft is saved, but {failedUploads.length === 1 ? "1 photo" : `${failedUploads.length} photos`} didn&apos;t upload:{" "}
          {failedUploads.map((f) => f.name).join(", ")}. Retry {failedUploads.length === 1 ? "it" : "them"} under Photos below.
        </p>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-8 rounded-2xl bg-card p-5 sm:p-8">
          <ProtectionNotice />
          <ImageManager
            artworkId={artwork.id}
            title={artwork.title}
            images={images}
            onChange={setImages}
            lockedReason={permissions(artwork).photosWhy}
            failedUploads={failedUploads}
          />
          <hr className="border-border" />
          <section aria-labelledby="details-title" className="space-y-4">
            <h2 id="details-title" className="text-lg font-medium">
              Details
            </h2>
            <ArtworkForm artwork={artwork} onSaved={merge} onDirtyChange={onDirtyChange} />
          </section>
        </div>
        <div className="space-y-5">
          <div className="rounded-2xl bg-card">
            <PublishPanel
              artwork={artwork}
              imageCount={images.length}
              dirty={dirty}
              licenceAccepted={licenceAccepted}
              onLicenceAccepted={() => setLicenceAccepted(true)}
              onChanged={merge}
            />
          </div>
          <div className="rounded-2xl bg-card">
            <DeleteArtwork artwork={artwork} onDeleted={() => router.push("/studio/artworks")} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EditArtworkPage() {
  const { id } = useParams();
  return <EditArtwork key={id} id={id} />;
}
