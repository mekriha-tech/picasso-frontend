"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Field from "@/components/studio/Field";
import { LISTING_CHOICES, LISTING_LABELS, STATUS_LABELS, isLocked } from "@/lib/artwork-status";
import { ApiError } from "@/lib/errors";
import { createMyArtwork, updateMyArtwork } from "@/lib/studio-api";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";

const TEXT_KEYS = ["title", "description", "year", "medium", "dimensions", "width_cm", "height_cm", "category", "price"];

const blank = () => ({
  title: "",
  description: "",
  year: "",
  medium: "",
  dimensions: "",
  width_cm: "",
  height_cm: "",
  category: "",
  listing_type: "sale",
  price: "",
});

// Form state is all strings. Money and centimetres stay strings end to end (never floats).
export function toFormValues(artwork) {
  if (!artwork) return blank();
  const v = blank();
  for (const key of TEXT_KEYS) v[key] = artwork[key] === null || artwork[key] === undefined ? "" : String(artwork[key]);
  v.listing_type = artwork.listing_type ?? "sale";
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
  if (values.listing_type === "sale") {
    const price = values.price.trim();
    if (!price) errors.price = "A price is required for items listed for sale.";
    else if (!DECIMAL.test(price)) errors.price = "Enter the price in rupees as a plain number, for example 16000 or 16000.50.";
    else if (/^[0.]+$/.test(price)) errors.price = "Price must be greater than 0.";
  }
  return errors;
}

// Create: every filled field. Edit: only what changed, so locked fields on a reserved or sold
// artwork are never re-sent. Blank text becomes null; `year` becomes an integer.
export function toPayload(values, baseline, { create }) {
  const payload = {};
  for (const key of [...TEXT_KEYS, "listing_type"]) {
    if (key === "price" && values.listing_type !== "sale") continue;
    const value = values[key].trim();
    if (!create && value === baseline[key].trim()) continue;
    if (create && value === "" && key !== "title") continue;
    payload[key] = value === "" ? null : key === "year" ? Number(value) : value;
  }
  return payload;
}

export default function ArtworkForm({ artwork = null, onSaved, onDirtyChange }) {
  const create = !artwork;
  const [baseline, setBaseline] = useState(() => toFormValues(artwork));
  const [values, setValues] = useState(() => toFormValues(artwork));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const locked = isLocked(artwork);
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
    if (locked) {
      delete found.title;
      delete found.price;
    }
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
    try {
      const result = create ? await createMyArtwork(payload) : await updateMyArtwork(artwork.id, payload);
      const next = toFormValues({ ...artwork, ...payload, ...result });
      setBaseline(next);
      setValues(next);
      setSaved(true);
      onSaved?.({ ...artwork, ...result }, { created: create });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields);
        const unknown = Object.keys(err.fields).some((k) => !(k in values));
        setFormError(Object.keys(err.fields).length && !unknown ? null : err.message);
      } else {
        setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  const lockNote = locked ? (
    <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
      This artwork is {artwork.sold ? "sold" : STATUS_LABELS[artwork.status].toLowerCase()}, so its title, price and listing type can no longer be
      changed. You can still edit the other details.
    </p>
  ) : null;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5">
      {lockNote}
      <Field label="Title" required value={values.title} onChange={set("title")} error={errors.title} disabled={locked} />
      <Field as="textarea" label="Description" value={values.description} onChange={set("description")} error={errors.description} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Year" inputMode="numeric" value={values.year} onChange={set("year")} error={errors.year} hint="Needed to publish." />
        <Field label="Medium" value={values.medium} onChange={set("medium")} error={errors.medium} hint="Needed to publish. For example: oil on canvas." />
      </div>
      <Field label="Dimensions" value={values.dimensions} onChange={set("dimensions")} error={errors.dimensions} hint="As you would write it, for example 60 x 90 cm." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Width (cm)" inputMode="decimal" value={values.width_cm} onChange={set("width_cm")} error={errors.width_cm} />
        <Field label="Height (cm)" inputMode="decimal" value={values.height_cm} onChange={set("height_cm")} error={errors.height_cm} />
      </div>
      <Field label="Category" value={values.category} onChange={set("category")} error={errors.category} hint="For example: landscape, portrait, abstract." />
      <Field
        as="select"
        label="Listing type"
        value={values.listing_type}
        onChange={set("listing_type")}
        error={errors.listing_type}
        disabled={locked}
        hint="Choose “For sale” to set a price, or “On display” to show it without selling."
      >
        {LISTING_CHOICES.map((type) => (
          <option key={type} value={type}>
            {LISTING_LABELS[type]}
          </option>
        ))}
      </Field>
      {values.listing_type === "sale" && (
        <Field
          label="Price (₹)"
          inputMode="decimal"
          value={values.price}
          onChange={set("price")}
          error={errors.price}
          disabled={locked}
          hint="In Indian rupees, numbers only."
        />
      )}

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="min-h-12 rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {saving ? "Saving…" : create ? "Create draft" : "Save changes"}
        </button>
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
