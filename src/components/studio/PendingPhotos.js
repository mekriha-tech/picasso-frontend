"use client";

import { useEffect, useRef, useState } from "react";
import { PROTECT_CLASS, protectProps } from "@/lib/protect";
import { IMAGE_LIMITS_TEXT, IMAGE_TYPES, checkImageFile } from "@/lib/upload";

const smallButton = "min-h-11 min-w-11 rounded-md border border-border-strong px-3 text-sm disabled:cursor-not-allowed disabled:opacity-40";

// Photos chosen on the Add artwork page, before the draft exists. `photos` is owned by the page:
// [{ key, file, url }] in upload order (the first becomes the main photo). Nothing is sent from
// here; the page uploads them after "Save draft".
export default function PendingPhotos({ photos, onChange, disabled = false }) {
  const inputRef = useRef(null);
  const next = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [problems, setProblems] = useState([]);
  const urls = useRef(new Set());

  // Preview URLs are released when the page goes away.
  useEffect(() => {
    const held = urls.current;
    return () => held.forEach((u) => URL.revokeObjectURL?.(u));
  }, []);

  function add(fileList) {
    const files = Array.from(fileList ?? []);
    if (!files.length) return;
    const ok = [];
    const bad = [];
    for (const file of files) {
      const problem = checkImageFile(file);
      if (problem) bad.push(`${file.name}: ${problem}`);
      else {
        const url = URL.createObjectURL?.(file) ?? null;
        if (url) urls.current.add(url);
        ok.push({ key: ++next.current, file, url });
      }
    }
    setProblems(bad);
    if (ok.length) onChange([...photos, ...ok]);
  }

  function remove(key) {
    const gone = photos.find((p) => p.key === key);
    if (gone?.url) {
      URL.revokeObjectURL?.(gone.url);
      urls.current.delete(gone.url);
    }
    onChange(photos.filter((p) => p.key !== key));
  }

  return (
    <section aria-labelledby="new-photos-title" className="space-y-4">
      <div>
        <h2 id="new-photos-title" className="text-lg font-medium">
          Photos
        </h2>
        <p className="text-sm text-muted-foreground">{IMAGE_LIMITS_TEXT} The first photo is the main photo shown in the gallery.</p>
      </div>
      <div
        data-testid="new-dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) add(e.dataTransfer?.files);
        }}
        className={`flex flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-center ${dragging ? "border-foreground bg-accent" : "border-border-strong"}`}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="min-h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          Add photos
        </button>
        <p className="text-sm text-muted-foreground">or drag and drop them here</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={IMAGE_TYPES.join(",")}
          aria-label="Choose photos"
          tabIndex={-1}
          className="sr-only"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {problems.length > 0 && (
        <ul role="alert" className="space-y-1 text-sm text-destructive">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {photos.length > 0 && (
        <ol aria-label="Chosen photos" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((p, i) => (
            <li key={p.key} className="rounded-lg border border-border p-2">
              <div className="aspect-square overflow-hidden rounded-md bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.url && <img src={p.url} alt={`Chosen photo ${i + 1}: ${p.file.name}`} {...protectProps} className={`h-full w-full object-contain ${PROTECT_CLASS}`} />}
              </div>
              <p className="mt-2 truncate text-xs text-muted-foreground">{p.file.name}</p>
              {i === 0 && <p className="text-xs font-semibold">Main photo</p>}
              <button type="button" className={`${smallButton} mt-2`} disabled={disabled} onClick={() => remove(p.key)} aria-label={`Remove ${p.file.name}`}>
                Remove
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
