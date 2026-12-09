"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { loginWithGoogle } from "@/lib/auth-api";
import { errorMessage } from "@/lib/errors";
import { finishLogin } from "@/lib/finish-login";
import { loadGoogleIdentity } from "@/lib/google-identity";

// Google's own "Sign in with Google" button (Identity Services). Its ID token goes to
// POST /auth/google; from there it behaves like any login, honouring ?next=. Renders nothing at
// all when NEXT_PUBLIC_GOOGLE_CLIENT_ID is unset.
//
// With `onCredential`, the button signs nobody in: the fresh ID token is handed to that function
// instead (used to confirm identity before setting a password).
export default function GoogleSignInButton({ text = "continue_with", className = "", onCredential: onToken }) {
  // Written out in full so Next can inline it at build time.
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const router = useRouter();
  const holder = useRef(null);
  const [error, setError] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const tokenHandler = useRef(onToken);
  useEffect(() => {
    tokenHandler.current = onToken;
  });

  useEffect(() => {
    if (!clientId) return undefined;
    let live = true;

    async function onCredential(response) {
      setError(null);
      if (tokenHandler.current) {
        tokenHandler.current(response.credential);
        return;
      }
      setSigningIn(true);
      try {
        const result = await loginWithGoogle(response.credential);
        router.push(await finishLogin(result));
      } catch (err) {
        // 401 covers a bad token and a deactivated account (whose text mentions a password):
        // one generic line, as API_REFERENCE asks. Anything else (503, network) is shown as is.
        // 422 is a token the server could not even read: same line.
        const generic = err?.status === 401 || err?.status === 422;
        if (live) setError(generic ? "We couldn’t sign you in with Google. Please try again." : errorMessage(err));
      } finally {
        if (live) setSigningIn(false);
      }
    }

    loadGoogleIdentity()
      .then((google) => {
        if (!live || !holder.current) return;
        google.initialize({ client_id: clientId, callback: onCredential });
        google.renderButton(holder.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          // Google accepts 200-400px.
          width: Math.min(400, Math.max(200, holder.current.offsetWidth || 320)),
        });
      })
      .catch((err) => live && setError(errorMessage(err)));

    return () => {
      live = false;
    };
  }, [clientId, text, router]);

  if (!clientId) return null;

  return (
    <div className={className}>
      <div ref={holder} data-testid="google-button" className="flex min-h-11 w-full justify-center" />
      {signingIn && (
        <p role="status" className="mt-2 text-center text-sm text-muted-foreground">
          Signing you in…
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-center text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
