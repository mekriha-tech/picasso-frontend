"use client";

import Link from "next/link";
import { useState } from "react";
import LicenceCheckbox from "@/components/LicenceCheckbox";
import { StatusBadge } from "@/components/studio/StatusBadge";
import { STATUS_LABELS, canPublish, canUnlist, hasReview, publishChecklist } from "@/lib/artwork-status";
import { errorMessage } from "@/lib/errors";
import { licenceError } from "@/lib/licence";
import { publishMyArtwork, submitMyArtwork, unlistMyArtwork, withdrawMyArtwork } from "@/lib/studio-api";

const solid = "min-h-11 w-full rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const outline = "min-h-11 w-full rounded-full border border-border-strong px-6 text-sm font-semibold disabled:opacity-50";

// Where the work is in its life, and the one step the artist can take next. With review
// (picasso-backend#59): submit -> in review (withdraw) -> published <-> unlisted. Without it:
// publish / unlist. The server remains the authority: its 409 copy is shown verbatim.
// licenceAccepted: from GET /studio/overview (false = show the licence box; undefined = unknown, hide it).
export default function PublishPanel({ artwork, imageCount, dirty = false, licenceAccepted, onLicenceAccepted, onChanged }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(null);
  const [licence, setLicence] = useState(false);
  const [licenceMessage, setLicenceMessage] = useState(null);
  const review = hasReview(artwork);
  const { status } = artwork;

  const submitting = review && status === "draft";
  const pending = review && status === "pending_review";
  const republishing = review && status === "unlisted" && artwork.approved;
  const unapproved = review && status === "unlisted" && !artwork.approved;
  const direct = !review && canPublish(status);
  const needsChecklist = submitting || direct;
  const checklist = publishChecklist(artwork, imageCount);
  const ready = checklist.every((c) => c.done);

  async function run(action, nextStatus) {
    setWorking(true);
    setError(null);
    setLicenceMessage(null);
    try {
      const result = await action(artwork.id, licence);
      if (licence && submitting) onLicenceAccepted?.();
      onChanged?.({ ...artwork, status: nextStatus, ...result });
    } catch (err) {
      const refused = submitting ? licenceError(err) : null;
      if (refused) setLicenceMessage(refused);
      else setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  }

  const step = (label, busy, action, nextStatus, { disabled = false, className = solid } = {}) => (
    <button
      type="button"
      onClick={() => run(action, nextStatus)}
      disabled={disabled || working}
      aria-describedby={dirty && disabled ? "publish-hint" : undefined}
      className={className}
    >
      {working ? busy : label}
    </button>
  );

  const saveFirst = (verb) =>
    dirty && (
      <p id="publish-hint" className="text-sm text-muted-foreground">
        Save your changes before {verb}.
      </p>
    );

  return (
    <section aria-labelledby="visibility-title" className="space-y-3 rounded-lg border border-border p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="visibility-title" className="text-lg font-medium">
          Visibility
        </h2>
        <StatusBadge status={status} />
      </div>

      {submitting && artwork.review_note && (
        <div className="rounded-md border border-destructive/40 p-3 text-sm">
          <p className="font-medium">Sent back by Canvico</p>
          <p className="mt-1 whitespace-pre-line break-words">{artwork.review_note}</p>
        </div>
      )}

      {needsChecklist && (
        <>
          <p className="text-sm text-muted-foreground">
            {submitting ? "To be reviewed, this artwork needs:" : "To publish, this artwork needs:"}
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
          {submitting && licenceAccepted === false && (
            <LicenceCheckbox checked={licence} onChange={setLicence} error={licenceMessage} disabled={working} />
          )}
          {saveFirst(submitting ? "submitting" : "publishing")}
          {submitting
            ? step("Submit for review", "Submitting…", submitMyArtwork, "pending_review", { disabled: !ready || dirty })
            : step("Publish", "Publishing…", publishMyArtwork, "published", { disabled: !ready || dirty })}
        </>
      )}

      {pending && (
        <>
          <p className="text-sm text-muted-foreground">
            Canvico is reviewing this work. It goes live once it is approved. Withdraw it if you need to change something.
          </p>
          {step("Withdraw", "Withdrawing…", withdrawMyArtwork, "draft", { className: outline })}
        </>
      )}

      {republishing && (
        <>
          <p className="text-sm text-muted-foreground">This work is approved and hidden from the gallery.</p>
          {saveFirst("republishing")}
          {step("Republish", "Publishing…", publishMyArtwork, "published", { disabled: dirty })}
        </>
      )}

      {unapproved && (
        <p className="text-sm text-muted-foreground">This artwork hasn&apos;t been approved yet. Contact us to publish it.</p>
      )}

      {canUnlist(status) && (
        <>
          <p className="text-sm text-muted-foreground">
            This artwork is visible in the gallery.{" "}
            {artwork.slug && (
              <Link href={`/artworks/${artwork.slug}`} className="underline">
                View it
              </Link>
            )}
          </p>
          {step("Unlist", "Unlisting…", unlistMyArtwork, "unlisted", { className: outline })}
        </>
      )}

      {!needsChecklist && !pending && !republishing && !unapproved && !canUnlist(status) && (
        <p className="text-sm text-muted-foreground">
          This artwork is {(STATUS_LABELS[status] ?? status).toLowerCase()}, so its visibility can&apos;t be changed here.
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
