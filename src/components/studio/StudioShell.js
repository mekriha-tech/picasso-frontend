"use client";

import Link from "next/link";
import Logo from "@/components/Logo";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import NotificationBell from "@/components/NotificationBell";
import { clearAccessToken, loadCurrentUser, logout } from "@/lib/auth-api";
import { loginPath } from "@/lib/redirect";
import { STUDIO_NAV } from "@/lib/studio-nav";

const StudioUserContext = createContext(null);
export const useStudioUser = () => useContext(StudioUserContext);

function NotAnArtist({ user }) {
  const pending = user.artist_status === "pending";
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-medium tracking-tight">
        {pending ? "Your artist application is under review" : "You’re not an artist yet"}
      </h1>
      <p className="mt-3 text-muted-foreground">
        {pending
          ? "We’ll open your studio as soon as it is approved."
          : "The studio is for approved artists. Once your artist application is approved you will find your profile and artworks here."}
      </p>
      <Link href="/home" className="mt-8 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">
        Back to the gallery
      </Link>
    </main>
  );
}

// Gate + chrome for everything under /studio. Gate: a logged-in user whose /auth/me has an
// artist_profile_id. Logged out -> login with ?next=; other users -> a friendly explanation.
export default function StudioShell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState({ status: "loading", user: null }); // loading | ok | denied | error
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let live = true;
    loadCurrentUser()
      .then((user) => {
        if (!live) return;
        if (!user) router.replace(loginPath(`${window.location.pathname}${window.location.search}`));
        else setState({ status: user.artist_profile_id ? "ok" : "denied", user });
      })
      .catch(() => live && setState({ status: "error", user: null }));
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

  if (state.status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p role="status" className="text-muted-foreground">
          Loading your studio…
        </p>
      </main>
    );
  }
  if (state.status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-center">
        <p role="alert" className="text-destructive">
          We couldn&apos;t load your studio. Check your connection and refresh the page.
        </p>
      </main>
    );
  }
  if (state.status === "denied") return <NotAnArtist user={state.user} />;

  const user = state.user;
  return (
    <StudioUserContext.Provider value={user}>
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-background">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
            <Link href="/studio" className="flex shrink-0 items-center gap-2 text-lg font-medium tracking-tight">
              <Logo className="h-8 sm:h-11" /> <span className="text-muted-foreground">Studio</span>
            </Link>
            <div className="flex items-center gap-1 whitespace-nowrap text-sm sm:gap-3">
              <NotificationBell refreshKey={pathname} />
              {/* At every width: it is the way back to the public site. */}
              <Link href="/home" className="flex min-h-11 items-center px-2 text-muted-foreground hover:text-foreground">
                View site
              </Link>
              {/* Decoration only, so it is what makes way on a phone. */}
              <span className="hidden sm:flex">
                <Avatar src={user.avatar_url} name={user.full_name || user.email} size={32} decorative />
              </span>
              <button
                type="button"
                onClick={signOut}
                disabled={signingOut}
                className="min-h-11 px-2 text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:opacity-60"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-6xl gap-8 px-4 py-6 sm:px-6 md:grid md:grid-cols-[12rem_1fr]">
          <nav aria-label="Studio" className="mb-6 md:mb-0">
            <ul className="flex gap-1 overflow-x-auto md:flex-col">
              {STUDIO_NAV.map((item) => {
                const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
                const base = "flex min-h-11 items-center whitespace-nowrap rounded-md px-3 text-sm";
                return (
                  <li key={item.href}>
                    {item.ready ? (
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`${base} ${active ? "bg-card font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <span aria-disabled="true" className={`${base} cursor-not-allowed text-muted-foreground/60`}>
                        {item.label}
                        <span className="ml-2 text-xs">soon</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <main id="studio-main" className="min-w-0">
            {children}
          </main>
        </div>
      </div>
    </StudioUserContext.Provider>
  );
}
