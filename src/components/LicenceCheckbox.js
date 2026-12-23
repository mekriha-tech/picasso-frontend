"use client";

import { useId } from "react";
import { LICENCE_LABEL } from "@/lib/licence";

// The licence tick-box, with the backend's message next to it when it refuses the submit.
export default function LicenceCheckbox({ checked, onChange, error, disabled = false }) {
  const id = useId();
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <span>{LICENCE_LABEL}</span>
      </label>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
