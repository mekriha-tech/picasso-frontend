"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import SetPasswordForm from "@/components/SetPasswordForm";
import SiteHeader from "@/components/home/SiteHeader";
import { loadCurrentUser } from "@/lib/auth-api";
import { PASSWORD_RULES_TEXT } from "@/lib/password";
import { homeFor, loginPath } from "@/lib/redirect";

const PAGE = "/account/password";

// One Password page for every signed-in account. Accounts with a password change it; accounts
// that only sign in with Google (has_password === false) first confirm with Google, then set one.
export default function PasswordPage() {
  const router = useRouter();
  const [state, setState] = useState({ step: "loading" }); // loading | error | change | set | done
  const [user, setUser] = useState(null);

  useEffect(() => {
    let live = true;
    loadCurrentUser()
      .then((me) => {
        if (!live) return;
        if (!me) return router.replace(loginPath(PAGE));
        setUser(me);
        setState({ step: me.has_password === false ? "set" : "change" });
      })
      .catch(() => live && setState({ step: "error" }));
    return () => {
      live = false;
    };
  }, [router]);

  const done = (kind) => () => setState({ step: "done", kind });

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href={user ? homeFor(user) : "/home"} className="flex min-h-11 items-center text-muted-foreground">
            ← Back
          </Link>
        }
      />
      <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Password</h1>

        {state.step === "loading" && (
          <p role="status" className="mt-6 text-muted-foreground">
            Loading…
          </p>
        )}
        {state.step === "error" && (
          <p role="alert" className="mt-6 text-destructive">
            We couldn&apos;t load your account. Check your connection and refresh the page.
          </p>
        )}

        {state.step === "change" && (
          <>
            <p className="mt-3 text-sm text-muted-foreground">
              Enter your current password, then choose a new one. {PASSWORD_RULES_TEXT} It can be up to 128 characters.
            </p>
            <div className="mt-6 rounded-2xl bg-card p-5 sm:p-8">
              <ChangePasswordForm onSuccess={done("changed")} />
            </div>
          </>
        )}

        {state.step === "set" && (
          <>
            <p className="mt-3 text-sm text-muted-foreground">
              You currently sign in with Google. Setting a password lets you also sign in with your email.{" "}
              {PASSWORD_RULES_TEXT} It can be up to 128 characters.
            </p>
            <div className="mt-6 rounded-2xl bg-card p-5 sm:p-8">
              <SetPasswordForm onSuccess={done("set")} />
            </div>
          </>
        )}

        {state.step === "done" && (
          <div role="status" className="mt-6 rounded-2xl bg-card p-5 sm:p-8">
            <h2 className="text-lg font-medium">{state.kind === "set" ? "Password set" : "Password changed"}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {state.kind === "set"
                ? "You can now sign in with your email and password, as well as with Google."
                : "Your new password is saved. You stay signed in on this device."}
            </p>
            <Link
              href={homeFor(user)}
              className="mt-6 flex h-12 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground"
            >
              Done
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
