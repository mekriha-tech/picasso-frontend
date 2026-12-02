"use client";

import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/studio/StatusBadge";
import { STATUS_LABELS, canPublish, canUnlist, publishChecklist } from "@/lib/artwork-status";
import { errorMessage } from "@/lib/errors";
import { publishMyArtwork, unlistMyArtwork } from "@/lib/studio-api";

// Publish / unlist, with the publish checklist shown before the artist tries. The server remains
// the authority: whatever it answers (409 copy) is shown verbatim.
export default function PublishPanel({ artwork, imageCount, dirty = false, onChanged }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(null);
  const checklist = publishChecklist(artwork, imageCount);
  const ready = checklist.every((c) => c.done);
  const publishable = canPublish(artwork.status);

  async function run(action, nextStatus) {
    setWorking(true);
    setError(null);
    try {
      const result = await action(artwork.id);
      onChanged?.({ ...artwork, status: nextStatus, ...result });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  }

  return (
    <section aria-labelledby="visibility-title" className="space-y-3 rounded-lg border border-border p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="visibility-title" className="text-lg font-medium">
          Visibility
        </h2>
        <StatusBadge status={artwork.status} />
      </div>

      {publishable && (
        <>
          <p className="text-sm text-muted-foreground">
            To publish, this artwork needs:
          </p>
          <ul aria-label="Publish checklist" className="space-y-1 text-sm">
            {checklist.map((c) => (
              <li key={c.key} className={c.done ? "" : "text-muted-foreground"}>
                <span aria-hidden="true">{c.done ? "✓ " : "○ "}</span>
                {c.label}
                <span className="sr-only">{c.done ? " (done)" : " (missing)"}</span>
              </li>
            ))}
          </ul>
          {dirty && <p id="publish-hint" className="text-sm text-muted-foreground">Save your changes before publishing.</p>}
          <button
            type="button"
            onClick={() => run(publishMyArtwork, "published")}
            disabled={!ready || dirty || working}
            aria-describedby={dirty ? "publish-hint" : undefined}
            className="min-h-11 w-full rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {working ? "Publishing…" : "Publish"}
          </button>
        </>
      )}

      {canUnlist(artwork.status) && (
        <>
          <p className="text-sm text-muted-foreground">
            This artwork is visible in the gallery.{" "}
            {artwork.slug && (
              <Link href={`/artworks/${artwork.slug}`} className="underline">
                View it
              </Link>
            )}
          </p>
          <button
            type="button"
            onClick={() => run(unlistMyArtwork, "unlisted")}
            disabled={working}
            className="min-h-11 w-full rounded-full border border-border-strong px-6 text-sm font-semibold disabled:opacity-50"
          >
            {working ? "Unlisting…" : "Unlist"}
          </button>
        </>
      )}

      {!publishable && !canUnlist(artwork.status) && (
        <p className="text-sm text-muted-foreground">
          This artwork is {(STATUS_LABELS[artwork.status] ?? artwork.status).toLowerCase()}, so its visibility can&apos;t be
          changed here.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
