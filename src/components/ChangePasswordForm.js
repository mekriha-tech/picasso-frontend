"use client";

import { useRef, useState } from "react";
import PasswordField from "@/components/PasswordField";
import { changePassword, loadCurrentUser, setAccessToken, setCurrentUser } from "@/lib/auth-api";
import { ApiError } from "@/lib/errors";
import { PASSWORD_PATTERN, PASSWORD_RULES_TEXT } from "@/lib/password";

// Where the API puts field errors -> which input shows them.
const FIELD_KEYS = {
  current_password: "current",
  new_password: "next",
};

// Self-contained: the same form serves the forced change after a temporary password and a
// future "Change password" settings page. Calls onSuccess(user) once the new session is stored.
export default function ChangePasswordForm({ onSuccess, submitLabel = "Change password" }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [loading, setLoading] = useState(false);
  const currentRef = useRef(null);
  const nextRef = useRef(null);
  const confirmRef = useRef(null);

  function fail(fieldErrors, general = null) {
    setErrors(fieldErrors);
    setFormError(general);
    // Move focus to the first invalid field so keyboard and screen-reader users land on it.
    const order = [
      ["current", currentRef],
      ["next", nextRef],
      ["confirm", confirmRef],
    ];
    order.find(([key]) => fieldErrors[key])?.[1].current?.focus();
  }

  async function onSubmit(event) {
    event.preventDefault();
    const found = {};
    if (!current) found.current = "Enter your current password.";
    if (!PASSWORD_PATTERN.test(next)) found.next = PASSWORD_RULES_TEXT;
    else if (next === current) found.next = "Choose a password different from your current one.";
    else if (confirm !== next) found.confirm = confirm ? "The two passwords do not match." : "Confirm your new password.";
    if (Object.keys(found).length) return fail(found);

    setErrors({});
    setFormError(null);
    setLoading(true);
    try {
      const result = await changePassword(current, next);
      setAccessToken(result.access_token);
      // The returned user may be the slim login shape; re-read /auth/me for artist_profile_id and
      // the cleared flag. If that fails the change itself still succeeded.
      setCurrentUser(null);
      let user;
      try {
        user = await loadCurrentUser({ force: true });
      } catch {
        user = { ...result.user, must_change_password: false };
        setCurrentUser(user);
      }
      await onSuccess?.(user);
    } catch (err) {
      if (!(err instanceof ApiError)) {
        // Network failure: nothing reached the server, the form keeps its values.
        return fail({}, err instanceof Error ? err.message : "Something went wrong. Please try again.");
      }
      const mapped = {};
      for (const [key, message] of Object.entries(err.fields)) {
        if (FIELD_KEYS[key]) mapped[FIELD_KEYS[key]] = message;
      }
      const unmapped = Object.keys(err.fields).some((k) => !FIELD_KEYS[k]);
      if (err.general) {
        // Plain-string errors: tie them to the field they are about when we can tell.
        if (err.status === 400 && /current password/i.test(err.general)) mapped.current = err.general;
        else if (err.status === 422 && !Object.keys(mapped).length) mapped.next = err.general;
      }
      const general = Object.keys(mapped).length && !unmapped ? null : err.message;
      fail(mapped, general);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        value={current}
        onChange={setCurrent}
        error={errors.current}
        inputRef={currentRef}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        value={next}
        onChange={setNext}
        error={errors.next}
        hint={errors.next === PASSWORD_RULES_TEXT ? undefined : PASSWORD_RULES_TEXT}
        inputRef={nextRef}
      />
      <PasswordField
        label="Confirm new password"
        autoComplete="new-password"
        value={confirm}
        onChange={setConfirm}
        error={errors.confirm}
        inputRef={confirmRef}
      />

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {loading ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
