"use client";

import { useRef, useState } from "react";
import ArtImage from "@/components/ArtImage";
import { errorMessage } from "@/lib/errors";
import { deleteMyImage, listMyImages, reorderMyImages, setMyPrimaryImage, uploadMyImage } from "@/lib/studio-api";
import { IMAGE_LIMITS_TEXT, IMAGE_TYPES, checkImageFile } from "@/lib/upload";

const bySortOrder = (list) => [...list].sort((a, b) => a.sort_order - b.sort_order);

const smallButton =
  "min-h-11 min-w-11 rounded-md border border-border-strong px-3 text-sm disabled:cursor-not-allowed disabled:opacity-40";

// Photos of one artwork: multi-file upload (picker or drag and drop) with per-file progress and
// the API's own error copy, reorder, set primary, delete. Each file is its own request, so one
// failure never blocks the rest. `images` is owned by the parent; onChange takes an updater.
// failedUploads: files that did not upload when the draft was created ({ file, name, error }); they
// start in the list as failed, each with its own Retry.
export default function ImageManager({ artworkId, title, images, onChange, lockedReason = null, failedUploads = [] }) {
  const inputRef = useRef(null);
  const nextKey = useRef(failedUploads.length);
  const [queue, setQueue] = useState(() =>
    failedUploads.map((f, i) => ({ key: i + 1, file: f.file, name: f.name, status: "error", progress: 0, error: f.error, retryable: true })),
  ); // { key, file, name, status: waiting|uploading|error, progress, error }
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false); // a reorder / primary / delete call is running
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  const chain = useRef(Promise.resolve());

  const patch = (key, changes) => setQueue((q) => q.map((i) => (i.key === key ? { ...i, ...changes } : i)));

  async function uploadOne(item) {
    patch(item.key, { status: "uploading", progress: 0, error: null });
    try {
      const image = await uploadMyImage(artworkId, item.file, {
        onProgress: (p) => patch(item.key, { progress: p }),
      });
      onChange((list) => [...list, image]);
      setQueue((q) => q.filter((i) => i.key !== item.key));
      setAnnouncement(`${item.name} uploaded.`);
    } catch (err) {
      const message = errorMessage(err, "Upload failed. Please try again.");
      patch(item.key, { status: "error", error: message });
      setAnnouncement(`${item.name} failed: ${message}`);
    }
  }

  // Files upload one after another so their order (and which becomes primary) is predictable.
  function enqueue(items) {
    for (const item of items) chain.current = chain.current.then(() => uploadOne(item));
    chain.current = chain.current.then(async () => {
      try {
        const fresh = await listMyImages(artworkId);
        onChange(() => fresh);
      } catch {
        // keep what we already have
      }
    });
  }

  function addFiles(fileList) {
    const files = Array.from(fileList ?? []);
    if (!files.length) return;
    setError(null);
    const items = files.map((file) => {
      const problem = checkImageFile(file);
      return {
        key: ++nextKey.current,
        file,
        name: file.name,
        status: problem ? "error" : "waiting",
        progress: 0,
        error: problem,
        retryable: !problem,
      };
    });
    setQueue((q) => [...q, ...items]);
    const valid = items.filter((i) => i.status === "waiting");
    if (valid.length) enqueue(valid);
  }

  function retry(item) {
    patch(item.key, { status: "waiting", error: null });
    enqueue([item]);
  }

  async function run(action, fallback) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  const ordered = bySortOrder(images);

  function move(index, delta) {
    const next = [...ordered];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    run(async () => {
      const result = await reorderMyImages(artworkId, next.map((i) => i.id));
      onChange(() => (Array.isArray(result) ? result : next.map((img, n) => ({ ...img, sort_order: n }))));
      setAnnouncement(`Photo moved to position ${index + delta + 1}.`);
    }, "The order could not be saved.");
  }

  function makePrimary(image) {
    run(async () => {
      const result = await setMyPrimaryImage(artworkId, image.id);
      onChange((list) => (Array.isArray(result) ? result : list.map((i) => ({ ...i, is_primary: i.id === image.id }))));
      setAnnouncement("Main photo updated.");
    }, "The main photo could not be changed.");
  }

  function remove(image) {
    run(async () => {
      await deleteMyImage(artworkId, image.id);
      onChange((list) => list.filter((i) => i.id !== image.id));
      setConfirming(null);
      setAnnouncement("Photo deleted.");
      try {
        // The server may promote another photo to primary.
        const fresh = await listMyImages(artworkId);
        onChange(() => fresh);
      } catch {
        // the deletion itself succeeded
      }
    }, "The photo could not be deleted.");
  }

  return (
    <section aria-labelledby="photos-title" className="space-y-4">
      <div>
        <h2 id="photos-title" className="text-lg font-medium">
          Photos
        </h2>
        <p className="text-sm text-muted-foreground">{IMAGE_LIMITS_TEXT} The main photo is shown in the gallery.</p>
      </div>

      {lockedReason && <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">{lockedReason}</p>}

      {!lockedReason && (
      <div
        data-testid="dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer?.files);
        }}
        className={`flex flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-center ${
          dragging ? "border-foreground bg-accent" : "border-border-strong"
        }`}
      >
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="min-h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
        >
          Add photos
        </button>
        <p className="text-sm text-muted-foreground">or drag and drop them here</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={IMAGE_TYPES.join(",")}
          aria-label="Choose photos to upload"
          tabIndex={-1}
          className="sr-only"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      )}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {queue.length > 0 && (
        <ul aria-label="Uploads" className="space-y-2">
          {queue.map((item) => (
            <li key={item.key} className="rounded-md border border-border p-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate font-medium">{item.name}</span>
                {item.status !== "error" && (
                  <span className="shrink-0 text-muted-foreground">
                    {item.status === "waiting" ? "Waiting…" : `${Math.round(item.progress * 100)}%`}
                  </span>
                )}
              </div>
              {item.status === "uploading" && (
                <div
                  role="progressbar"
                  aria-label={`Uploading ${item.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(item.progress * 100)}
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-border"
                >
                  <div className="h-full bg-primary" style={{ width: `${item.progress * 100}%` }} />
                </div>
              )}
              {item.status === "error" && (
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-destructive">{item.error}</p>
                  <span className="flex gap-2">
                    {item.retryable && (
                      <button type="button" className={smallButton} onClick={() => retry(item)} aria-label={`Retry ${item.name}`}>
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      className={smallButton}
                      onClick={() => setQueue((q) => q.filter((i) => i.key !== item.key))}
                      aria-label={`Dismiss ${item.name}`}
                    >
                      Dismiss
                    </button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {ordered.length > 0 && (
        <ol aria-label="Photos of this artwork" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ordered.map((image, index) => {
            const n = index + 1;
            return (
              <li key={image.id} className="rounded-lg border border-border p-2">
                <div className="aspect-square overflow-hidden rounded-md bg-muted">
                  <ArtImage
                    src={image.preview_url || image.url}
                    alt={image.alt_text || `Photo ${n} of ${title || "this artwork"}`}
                    className="h-full w-full object-contain"
                    fallbackClassName="h-full"
                  />
                </div>
                {image.is_primary && <p className="mt-2 text-xs font-semibold">Main photo</p>}
                {!lockedReason && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className={smallButton} disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label={`Move photo ${n} earlier`}>
                    ↑
                  </button>
                  <button type="button" className={smallButton} disabled={busy || index === ordered.length - 1} onClick={() => move(index, 1)} aria-label={`Move photo ${n} later`}>
                    ↓
                  </button>
                  {!image.is_primary && (
                    <button type="button" className={smallButton} disabled={busy} onClick={() => makePrimary(image)} aria-label={`Make photo ${n} the main photo`}>
                      Make main
                    </button>
                  )}
                  {confirming === image.id ? (
                    <span className="flex w-full flex-wrap items-center gap-2 text-sm">
                      Delete this photo?
                      <button type="button" className={`${smallButton} text-destructive`} disabled={busy} onClick={() => remove(image)}>
                        Yes, delete
                      </button>
                      <button type="button" className={smallButton} onClick={() => setConfirming(null)}>
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button type="button" className={smallButton} disabled={busy} onClick={() => setConfirming(image.id)} aria-label={`Delete photo ${n}`}>
                      Delete
                    </button>
                  )}
                </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
