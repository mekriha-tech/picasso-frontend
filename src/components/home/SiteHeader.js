"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AccountMenu from "@/components/home/AccountMenu";
import NotificationBell from "@/components/NotificationBell";
import Logo from "@/components/Logo";
import { clearAccessToken, loadCurrentUser, logout } from "@/lib/auth-api";
import useFreshUser from "@/lib/useFreshUser";

// `right` is always shown; `guest` only to visitors (signed-in users get the account menu, and the
// logo takes them to /home). Visitors who never logged in cause no auth requests (see initSession).
export default function SiteHeader({ right, guest = null }) {
  const router = useRouter();
  const [user, setUser] = useState(null);

  useEffect(() => {
    let live = true;
    loadCurrentUser()
      .then((me) => live && setUser(me))
      .catch(() => {
        // Offline or expired session: the page stays as a visitor sees it.
      });
    return () => {
      live = false;
    };
  }, []);

  useFreshUser(setUser, Boolean(user));

  async function signOut() {
    try {
      await logout();
    } catch {
      // clear locally either way
    }
    clearAccessToken();
    setUser(null);
    router.push("/");
  }

  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href={user ? "/home" : "/"} className="shrink-0">
          <Logo />
        </Link>
        <div className="flex items-center gap-4 text-sm">
          {right}
          {user ? (
            <>
              <NotificationBell />
              <AccountMenu user={user} onSignOut={signOut} />
            </>
          ) : (
            guest
          )}
        </div>
      </div>
    </header>
  );
}
