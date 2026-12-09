"use client";

import { useRef, useState } from "react";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import PasswordField from "@/components/PasswordField";
import { loadCurrentUser, setAccessToken, setCurrentUser, setPassword } from "@/lib/auth-api";
import { ApiError, errorMessage } from "@/lib/errors";
import { PASSWORD_RULES_TEXT, passwordProblem } from "@/lib/password";

// The backend accepts a Google credential for 5 minutes. Ask again a little before that so the
// visitor is not sent to a failure they could have avoided.
const CREDENTIAL_MAX_AGE_MS = 4 * 60 * 1000;

// For accounts that sign in with Google and have no password yet. Step 1: confirm with Google
// (a fresh ID token, held in memory only). Step 2: choose the password. Calls onSuccess(user) once
// the new session is stored.
export default function SetPasswordForm({ onSuccess }) {
  const [credential, setCredential] = useState(null); // { token, at }
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [loading, setLoading] = useState(false);
  const nextRef = useRef(null);
  const confirmRef = useRef(null);

  function backToGoogle(message) {
    setCredential(null);
    setErrors({});
    setFormError(message);
  }

  async function onSubmit(event) {
    event.preventDefault();
    const found = {};
    if (passwordProblem(next)) found.next = passwordProblem(next);
    else if (confirm !== next) found.confirm = confirm ? "The two passwords do not match." : "Confirm your new password.";
    if (Object.keys(found).length) {
      setErrors(found);
      setFormError(null);
      (found.next ? nextRef : confirmRef).current?.focus();
      return;
    }
    if (Date.now() - credential.at > CREDENTIAL_MAX_AGE_MS) {
      return backToGoogle("Your Google confirmation has expired. Please confirm with Google again.");
    }

    setErrors({});
    setFormError(null);
    setLoading(true);
    try {
      const result = await setPassword(credential.token, next);
      setAccessToken(result.access_token);
      setCurrentUser(null);
      let user;
      try {
        user = await loadCurrentUser({ force: true });
      } catch {
        user = { ...result.user, has_password: true };
        setCurrentUser(user);
      }
      setCredential(null);
      await onSuccess?.(user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Stale or wrong-account credential: a new one is needed. Backend text, verbatim.
        return backToGoogle(err.message);
      }
      if (err instanceof ApiError && err.status === 422) {
        setErrors({ next: err.fields.new_password ?? err.general ?? err.message });
        nextRef.current?.focus();
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }

  if (!credential) {
    return (
      <div>
        <h2 className="text-lg font-medium text-foreground">Step 1 of 2: Confirm with Google</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in with Google once more so we know it is you. You will stay signed in.
        </p>
        {formError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {formError}
          </p>
        )}
        <GoogleSignInButton
          className="mt-4"
          onCredential={(token) => {
            setFormError(null);
            setCredential({ token, at: Date.now() });
          }}
        />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <h2 className="text-lg font-medium text-foreground">Step 2 of 2: Choose a password</h2>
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
        {loading ? "Saving…" : "Set password"}
      </button>
    </form>
  );
}
