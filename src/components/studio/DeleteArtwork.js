"use client";

import { useState } from "react";
import { STATUS_LABELS, isLocked } from "@/lib/artwork-status";
import { errorMessage } from "@/lib/errors";
import { deleteMyArtwork } from "@/lib/studio-api";

const button = "min-h-11 rounded-full border px-6 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

// Delete with a confirmation step. Reserved and sold artworks can't be deleted (nor have their
// price edited): say why up front, and show the API's 409 copy if it disagrees anyway.
export default function DeleteArtwork({ artwork, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(null);
  const locked = isLocked(artwork);

  async function remove() {
    setWorking(true);
    setError(null);
    try {
      await deleteMyArtwork(artwork.id);
      onDeleted?.();
    } catch (err) {
      setError(errorMessage(err));
      setConfirming(false);
      setWorking(false);
    }
  }

  return (
    <section aria-labelledby="delete-title" className="space-y-3 rounded-lg border border-border p-4">
      <h2 id="delete-title" className="text-lg font-medium">
        Delete artwork
      </h2>
      {locked ? (
        <p id="delete-why" className="text-sm text-muted-foreground">
          This artwork is {artwork.sold ? "sold" : STATUS_LABELS[artwork.status].toLowerCase()}. A buyer is involved, so it can&apos;t be deleted and its
          price can&apos;t be changed.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">It disappears from the gallery and from your studio.</p>
      )}

      {confirming ? (
        <div role="alertdialog" aria-labelledby="delete-confirm" className="space-y-3 rounded-md bg-muted p-3">
          <p id="delete-confirm" className="text-sm font-medium">
            Delete “{artwork.title}”? This can&apos;t be undone from the studio.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" autoFocus onClick={() => setConfirming(false)} disabled={working} className={`${button} border-border-strong`}>
              Keep it
            </button>
            <button type="button" onClick={remove} disabled={working} className={`${button} border-destructive text-destructive`}>
              {working ? "Deleting…" : "Yes, delete"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={locked}
          aria-describedby={locked ? "delete-why" : undefined}
          className={`${button} border-destructive text-destructive`}
        >
          Delete
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
