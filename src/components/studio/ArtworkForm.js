"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Field from "@/components/studio/Field";
import { LISTING_LABELS, permissions } from "@/lib/artwork-status";
import { ApiError } from "@/lib/errors";
import { formatINR } from "@/lib/format";
import { createMyArtwork, updateMyArtwork } from "@/lib/studio-api";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";

const TEXT_KEYS = ["title", "description", "year", "medium", "dimensions", "width_cm", "height_cm", "category"];

const blank = () => ({
  title: "",
  description: "",
  year: "",
  medium: "",
  dimensions: "",
  width_cm: "",
  height_cm: "",
  category: "",
});

// Form state is all strings. Centimetres stay strings end to end (never floats).
export function toFormValues(artwork) {
  if (!artwork) return blank();
  const v = blank();
  for (const key of TEXT_KEYS) v[key] = artwork[key] === null || artwork[key] === undefined ? "" : String(artwork[key]);
  return v;
}

const DECIMAL = /^\d{1,7}(\.\d{1,2})?$/;

export function validate(values) {
  const errors = {};
  if (!values.title.trim()) errors.title = "Give the artwork a title.";
  if (values.year.trim() && !/^\d{4}$/.test(values.year.trim())) errors.year = "Enter a four-digit year, for example 2024.";
  for (const key of ["width_cm", "height_cm"]) {
    if (values[key].trim() && !DECIMAL.test(values[key].trim())) errors[key] = "Enter a number in centimetres, for example 60 or 60.5.";
  }
  return errors;
}

// Create: every filled field. Edit: only what changed, so locked fields are never re-sent.
// Blank text becomes null; `year` becomes an integer. Price and listing type are never sent.
export function toPayload(values, baseline, { create }) {
  const payload = {};
  for (const key of TEXT_KEYS) {
    const value = values[key].trim();
    if (!create && value === baseline[key].trim()) continue;
    if (create && value === "" && key !== "title") continue;
    payload[key] = value === "" ? null : key === "year" ? Number(value) : value;
  }
  return payload;
}

// What Canvico decided about selling the work, for reading only.
function Listing({ artwork }) {
  if (!artwork) {
    return (
      <p className="text-sm text-muted-foreground">Canvico decides whether a work is for sale, and sets its price.</p>
    );
  }
  const price = formatINR(artwork.price);
  return (
    <div className="rounded-md bg-muted p-3 text-sm">
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <div>
          <dt className="text-muted-foreground">Listing type</dt>
          <dd className="font-medium">{LISTING_LABELS[artwork.listing_type] ?? artwork.listing_type}</dd>
        </div>
        {price && (
          <div>
            <dt className="text-muted-foreground">Price</dt>
            <dd className="font-medium">{price}</dd>
          </div>
        )}
      </dl>
      <p className="mt-2 text-muted-foreground">Set by Canvico. Contact us to change it.</p>
    </div>
  );
}

// onSaved(artwork, { created }) runs after a successful save and may return a promise: the form
// stays busy (showing `busyLabel` when given) until it settles. Its own errors are the caller's.
export default function ArtworkForm({ artwork = null, onSaved, onDirtyChange, busyLabel = null }) {
  const create = !artwork;
  const [baseline, setBaseline] = useState(() => toFormValues(artwork));
  const [values, setValues] = useState(() => toFormValues(artwork));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const { fields, fieldsWhy } = permissions(artwork);
  const frozen = fields === "none";
  const off = (key) => frozen || (fields === "description" && key !== "description") || (fields === "not-title" && key === "title");
  const formRef = useRef(null);

  // Move focus to the first field with an error, for keyboard and screen-reader users.
  useEffect(() => {
    formRef.current?.querySelector("[aria-invalid='true']")?.focus();
  }, [errors]);

  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(baseline), [values, baseline]);
  useUnsavedChanges(dirty && !saving);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const set = (key) => (value) => {
    setSaved(false);
    setValues((v) => ({ ...v, [key]: value }));
  };

  async function onSubmit(event) {
    event.preventDefault();
    const found = validate(values);
    // Locked fields cannot be changed, so they must not block saving the others.
    for (const key of Object.keys(found)) if (off(key)) delete found[key];
    if (Object.keys(found).length) {
      setErrors(found);
      setFormError(null);
      return;
    }
    const payload = toPayload(values, baseline, { create });
    if (!create && Object.keys(payload).length === 0) {
      setErrors({});
      setSaved(true);
      return;
    }
    setErrors({});
    setFormError(null);
    setSaving(true);
    let result;
    try {
      result = create ? await createMyArtwork(payload) : await updateMyArtwork(artwork.id, payload);
      const next = toFormValues({ ...artwork, ...payload, ...result });
      setBaseline(next);
      setValues(next);
      setSaved(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields);
        const unknown = Object.keys(err.fields).some((k) => !(k in values));
        setFormError(Object.keys(err.fields).length && !unknown ? null : err.message);
      } else {
        setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      }
      setSaving(false);
      return;
    }
    try {
      await onSaved?.({ ...artwork, ...result }, { created: create });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5">
      {fieldsWhy && <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">{fieldsWhy}</p>}
      <Field label="Title" required value={values.title} onChange={set("title")} error={errors.title} disabled={off("title")} />
      <Field as="textarea" label="Description" value={values.description} onChange={set("description")} error={errors.description} disabled={off("description")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Year" inputMode="numeric" value={values.year} onChange={set("year")} error={errors.year} hint="Required." disabled={off("year")} />
        <Field label="Medium" value={values.medium} onChange={set("medium")} error={errors.medium} hint="Required. For example: oil on canvas." disabled={off("medium")} />
      </div>
      <Field label="Dimensions" value={values.dimensions} onChange={set("dimensions")} error={errors.dimensions} hint="As you would write it, for example 60 x 90 cm." disabled={off("dimensions")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Width (cm)" inputMode="decimal" value={values.width_cm} onChange={set("width_cm")} error={errors.width_cm} disabled={off("width_cm")} />
        <Field label="Height (cm)" inputMode="decimal" value={values.height_cm} onChange={set("height_cm")} error={errors.height_cm} disabled={off("height_cm")} />
      </div>
      <Field label="Category" value={values.category} onChange={set("category")} error={errors.category} hint="For example: landscape, portrait, abstract." disabled={off("category")} />
      <Listing artwork={artwork} />

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        {!frozen && (
          <button
            type="submit"
            disabled={saving}
            className="min-h-12 rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {saving ? (busyLabel ?? "Saving…") : create ? "Save draft" : "Save changes"}
          </button>
        )}
        {dirty && !saving && <p className="text-sm text-muted-foreground">You have unsaved changes.</p>}
        {saved && !dirty && (
          <p role="status" className="text-sm text-muted-foreground">
            Saved.
          </p>
        )}
      </div>
    </form>
  );
}
