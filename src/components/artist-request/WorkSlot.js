"use client";

import { PROTECT_CLASS, protectProps } from "@/lib/protect";
import { IMAGE_LIMITS_TEXT, IMAGE_TYPES } from "@/lib/upload";

const inputCls =
  "h-12 w-full rounded-md border border-ring/40 bg-accent px-3 text-base text-foreground outline-none focus:border-foreground aria-[invalid=true]:border-destructive";
const action = "min-h-11 rounded-full border border-border-strong px-4 text-sm disabled:opacity-60";

// One of the two optional work photos: pick, preview, replace or remove, and a title.
//   photo: the preview URL (local pick or the saved one), or null for an empty slot.
//   progress: 0..1 while uploading, otherwise null. error: why the photo or the upload failed.
export default function WorkSlot({ index, photo, title, titleError, titleRef, error, progress, disabled, onPick, onRemove, onTitle }) {
  const n = index + 1;
  const fileId = `ar-work-${index}`;
  const titleId = `${fileId}-title`;
  const uploading = progress !== null;

  const picker = (label, cls) => (
    <label className={`${cls} flex cursor-pointer items-center justify-center focus-within:ring-2 focus-within:ring-ring`}>
      <span>{label}</span>
      <input
        id={fileId}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
    </label>
  );

  return (
    <div className="rounded-lg border border-border p-3">
      <p className="mb-2 text-sm font-medium">Work {n}</p>
      {photo ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt={title ? `Preview of ${title}` : `Preview of work ${n}`}
            {...protectProps}
            className={`max-h-56 w-full rounded-md bg-muted object-contain ${PROTECT_CLASS}`}
          />
          {uploading && (
            <div role="status" className="mt-2 text-sm text-muted-foreground">
              Uploading… {Math.round(progress * 100)}%
              <progress className="mt-1 block h-1.5 w-full" max={1} value={progress} aria-label={`Uploading work ${n}`} />
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {picker("Replace photo", action)}
            <button type="button" onClick={onRemove} disabled={disabled} className={action} aria-label={`Remove work ${n}`}>
              Remove
            </button>
          </div>
          <label htmlFor={titleId} className="mb-1 mt-3 block text-sm">
            Title of work {n}
          </label>
          <input
            id={titleId}
            ref={titleRef}
            className={inputCls}
            value={title}
            maxLength={200}
            onChange={(e) => onTitle(e.target.value)}
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? `${titleId}-error` : undefined}
          />
          {titleError && (
            <p id={`${titleId}-error`} className="mt-1 text-sm text-destructive">
              {titleError}
            </p>
          )}
        </>
      ) : (
        picker("Add a photo", "min-h-24 w-full rounded-md border border-dashed border-border-strong text-sm")
      )}
      {!photo && <p className="mt-1 text-xs text-muted-foreground">{IMAGE_LIMITS_TEXT}</p>}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
