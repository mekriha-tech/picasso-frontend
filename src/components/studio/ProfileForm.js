"use client";

import { useState } from "react";
import Field from "@/components/studio/Field";
import { ApiError } from "@/lib/errors";
import { updateMyProfile } from "@/lib/studio-api";

const toForm = (p) => ({
  display_name: p.display_name ?? "",
  primary_medium: p.primary_medium ?? "",
  years_practising: p.years_practising ?? "",
  statement: p.statement ?? "",
  website_url: p.website_url ?? "",
  instagram: p.instagram ?? "",
  location: p.location ?? "",
});

// Edits the artist's own profile. Server validation errors (string, field-keyed object or
// FastAPI array) land on the right field; anything not tied to a field shows above the button.
export default function ProfileForm({ profile, onSaved }) {
  const [values, setValues] = useState(() => toForm(profile));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = (key) => (value) => {
    setSaved(false);
    setValues((v) => ({ ...v, [key]: value }));
  };

  async function onSubmit(event) {
    event.preventDefault();
    const found = {};
    // Same copy as the API for its two required fields.
    if (!values.display_name.trim()) found.display_name = "Tell us your display name.";
    if (!values.primary_medium.trim()) found.primary_medium = "Tell us your primary medium.";
    const years = String(values.years_practising).trim();
    if (years !== "" && !/^\d{1,3}$/.test(years)) found.years_practising = "Enter a whole number of years.";
    if (Object.keys(found).length) {
      setErrors(found);
      setFormError(null);
      return;
    }
    setErrors({});
    setFormError(null);
    setSaving(true);
    try {
      const updated = await updateMyProfile({
        display_name: values.display_name.trim(),
        primary_medium: values.primary_medium.trim(),
        years_practising: years === "" ? null : Number(years),
        statement: values.statement.trim() || null,
        website_url: values.website_url.trim() || null,
        instagram: values.instagram.trim() || null,
        location: values.location.trim() || null,
      });
      setValues(toForm(updated));
      setSaved(true);
      onSaved?.(updated);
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

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Field label="Display name" required value={values.display_name} onChange={set("display_name")} error={errors.display_name} autoComplete="name" />
      <Field label="Primary medium" required value={values.primary_medium} onChange={set("primary_medium")} error={errors.primary_medium} hint="For example: oil on canvas." />
      <Field
        label="Years practising"
        type="text"
        inputMode="numeric"
        value={values.years_practising}
        onChange={set("years_practising")}
        error={errors.years_practising}
      />
      <Field label="Location" value={values.location} onChange={set("location")} error={errors.location} autoComplete="address-level2" />
      <Field as="textarea" label="Artist statement" value={values.statement} onChange={set("statement")} error={errors.statement} />
      <Field label="Website" type="url" value={values.website_url} onChange={set("website_url")} error={errors.website_url} hint="Must start with https://" autoComplete="url" />
      <Field label="Instagram" value={values.instagram} onChange={set("instagram")} error={errors.instagram} hint="Your handle or profile link." />

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="min-h-12 rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save profile"}
        </button>
        {saved && (
          <p role="status" className="text-sm text-muted-foreground">
            Saved.
          </p>
        )}
      </div>
    </form>
  );
}
