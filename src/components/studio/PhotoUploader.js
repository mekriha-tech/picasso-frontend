"use client";

import { useEffect, useId, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { errorMessage } from "@/lib/errors";
import { uploadMyPhoto } from "@/lib/studio-api";
import { IMAGE_LIMITS_TEXT, IMAGE_TYPES, checkImageFile } from "@/lib/upload";

// Current photo + replace flow: choose a file, preview it, upload with progress, show the API's
// own error copy on failure (the old photo stays untouched until the upload succeeds).
// Calls onChange(avatarUrl) after a successful upload so the page updates without a reload.
export default function PhotoUploader({ name, avatarUrl, onChange }) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const inputRef = useRef(null);
  const [chosen, setChosen] = useState(null); // { file, url }
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const file = chosen?.file ?? null;
  const preview = chosen?.url ?? null;

  // Object URLs are created when a file is picked and released when it is replaced or the
  // component goes away.
  const urlRef = useRef(null);
  useEffect(() => () => urlRef.current && URL.revokeObjectURL(urlRef.current), []);
  function choose(next) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = next ? URL.createObjectURL(next) : null;
    setChosen(next ? { file: next, url: urlRef.current } : null);
  }

  function pick(event) {
    const picked = event.target.files?.[0];
    event.target.value = "";
    setDone(false);
    if (!picked) return;
    const problem = checkImageFile(picked);
    if (problem) {
      choose(null);
      setError(problem);
      return;
    }
    setError(null);
    choose(picked);
  }

  function cancel() {
    choose(null);
    setError(null);
  }

  async function upload() {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    setError(null);
    try {
      const res = await uploadMyPhoto(file, { onProgress: setProgress });
      setDone(true);
      choose(null);
      onChange?.(res?.avatar_url ?? null);
    } catch (err) {
      setError(errorMessage(err, "The photo could not be uploaded. Please try again."));
    } finally {
      setUploading(false);
    }
  }

  const percent = Math.round(progress * 100);
  return (
    <section aria-labelledby={`${inputId}-title`} className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      <Avatar src={preview ?? avatarUrl} name={name} size={96} />
      <div className="min-w-0">
        <h2 id={`${inputId}-title`} className="font-medium">
          Profile photo
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{IMAGE_LIMITS_TEXT}</p>

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          onChange={pick}
          disabled={uploading}
          aria-describedby={error ? errorId : undefined}
          className="sr-only"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!file ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="min-h-11 rounded-full border border-border-strong px-5 text-sm font-medium disabled:opacity-60"
            >
              {avatarUrl ? "Replace photo" : "Choose photo"}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={upload}
                disabled={uploading}
                className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {uploading ? `Uploading… ${percent}%` : "Upload photo"}
              </button>
              <button
                type="button"
                onClick={cancel}
                disabled={uploading}
                className="min-h-11 px-3 text-sm text-muted-foreground underline underline-offset-2 disabled:opacity-60"
              >
                Cancel
              </button>
            </>
          )}
        </div>

        {uploading && (
          <div
            role="progressbar"
            aria-label="Photo upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-3 h-2 w-48 max-w-full overflow-hidden rounded-full bg-border"
          >
            <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
          </div>
        )}
        {error && (
          <p id={errorId} role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {done && !error && (
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            Photo updated.
          </p>
        )}
      </div>
    </section>
  );
}
