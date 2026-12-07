"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AccountMenu from "@/components/home/AccountMenu";
import { clearAccessToken, loadCurrentUser, logout } from "@/lib/auth-api";

// The account corner of SiteHeader: the avatar menu when signed in, otherwise `guest`.
// Visitors who never logged in cause no auth requests (see initSession).
export default function HeaderAccount({ guest = null }) {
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

  return user ? <AccountMenu user={user} onSignOut={signOut} /> : guest;
}
