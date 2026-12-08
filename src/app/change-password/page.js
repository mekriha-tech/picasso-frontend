"use client";

import Logo from "@/components/Logo";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { clearAccessToken, loadCurrentUser, logout } from "@/lib/auth-api";
import { loginPath, nextOrHome } from "@/lib/redirect";

// Forced screen for accounts with a temporary password. Unflagged users never see it: they are
// sent on to their normal landing page.
export default function ChangePasswordPage() {
  const router = useRouter();
  const [state, setState] = useState("loading"); // loading | form
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let live = true;
    loadCurrentUser()
      .then((user) => {
        if (!live) return;
        if (!user) router.replace(loginPath("/change-password"));
        else if (!user.must_change_password) router.replace(nextOrHome(user));
        else setState("form");
      })
      .catch(() => {
        // Can't tell (network or expired session): show the form; the API still decides.
        if (live) setState("form");
      });
    return () => {
      live = false;
    };
  }, [router]);

  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
    } catch {
      // clear locally either way
    }
    clearAccessToken();
    router.push("/");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 sm:px-6">
      <Logo className="mb-6 h-16" sizes="150px" />
      <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-[0_1px_2px_rgba(0,0,0,0.06)] sm:p-10">
        <h1 className="text-[1.75rem] font-medium leading-tight tracking-tight text-foreground sm:text-[2rem]">
          Choose a new password
        </h1>
        {state === "loading" ? (
          <p role="status" className="mt-6 text-muted-foreground">
            Loading…
          </p>
        ) : (
          <>
            <p className="mt-3 text-base text-muted-foreground">
              Your account was set up for you. Choose your own password to continue.
            </p>
            <div className="mt-8">
              <ChangePasswordForm onSuccess={(user) => router.replace(nextOrHome(user))} />
            </div>
          </>
        )}
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className="mt-6 w-full py-2 text-center text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:opacity-60"
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </main>
  );
}
