"use client";

import { useId } from "react";

// Labelled input / textarea / select with an inline error and optional hint, wired through
// aria-describedby and aria-invalid. 16px text so iOS does not zoom on focus.
export default function Field({
  label,
  value,
  onChange,
  error,
  hint,
  as = "input",
  type = "text",
  required = false,
  children,
  ...rest
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  const Tag = as;
  const cls = `w-full rounded-md border bg-background px-3 py-2.5 text-base text-foreground outline-none transition-colors focus:border-foreground ${
    error ? "border-destructive" : "border-border-strong"
  }`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      <Tag
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        aria-required={required || undefined}
        className={`${cls} ${as === "textarea" ? "min-h-32" : "min-h-11"}`}
        {...(as === "input" ? { type } : {})}
        {...rest}
      >
        {children}
      </Tag>
      {hint && (
        <p id={hintId} className="mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
