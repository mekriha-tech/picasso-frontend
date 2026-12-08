"use client";

import { useState } from "react";
import { hasReview, permissions } from "@/lib/artwork-status";
import { errorMessage } from "@/lib/errors";
import { deleteMyArtwork } from "@/lib/studio-api";

const button = "min-h-11 rounded-full border px-6 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

// Delete with a confirmation step. When the work can't be deleted, say why up front, and show the
// API's 409 copy if it disagrees anyway.
export default function DeleteArtwork({ artwork, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(null);
  const { canDelete, deleteWhy } = permissions(artwork);
  // An approved work offers no Delete button at all.
  const hidden = !canDelete && hasReview(artwork);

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
      {canDelete ? (
        <p className="text-sm text-muted-foreground">It disappears from the gallery and from your studio.</p>
      ) : (
        <p id="delete-why" className="text-sm text-muted-foreground">
          {deleteWhy}
        </p>
      )}

      {hidden ? null : confirming ? (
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
          disabled={!canDelete}
          aria-describedby={canDelete ? undefined : "delete-why"}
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
