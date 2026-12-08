"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadCurrentUser, onPasswordChangeRequired } from "@/lib/auth-api";
import { CHANGE_PASSWORD_PATH, changePasswordPath } from "@/lib/redirect";

// The legal pages stay readable for everyone, whatever the state of their account.
const READABLE = ["/privacy", "/terms"];

// Route guard for accounts that still have a temporary password. Wraps every page (root layout):
//  - on each navigation it reads the user (cached, GET /auth/me) and, if must_change_password
//    is set, replaces whatever page was requested with a redirect to /change-password;
//  - any API call that answers 403 password_change_required triggers the same redirect;
//  - while blocked it renders no page content at all, only the redirect notice.
// Logged-out visitors and unflagged users are never affected. The server enforces the same rule
// on every endpoint, so this is the user-facing half of it.
export default function SessionGuard({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [blocked, setBlocked] = useState(false);
  const onChangePage = pathname === CHANGE_PASSWORD_PATH;
  const open = onChangePage || READABLE.includes(pathname);

  useEffect(() => {
    const send = () => {
      setBlocked(true);
      const here = `${window.location.pathname}${window.location.search}`;
      if (!here.startsWith(CHANGE_PASSWORD_PATH)) router.replace(changePasswordPath(here));
    };
    return onPasswordChangeRequired(send);
  }, [router]);

  useEffect(() => {
    if (open) return undefined; // the change-password page does its own check
    let live = true;
    loadCurrentUser()
      .then((user) => {
        if (!live) return;
        if (user?.must_change_password) {
          setBlocked(true);
          router.replace(changePasswordPath(`${window.location.pathname}${window.location.search}`));
        } else {
          setBlocked(false);
        }
      })
      .catch(() => {
        // A failed lookup (offline, expired session) does not block browsing; the server still
        // enforces the rule on every API call.
      });
    return () => {
      live = false;
    };
  }, [pathname, open, router]);

  if (blocked && !open) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6">
        <p role="status" className="text-muted-foreground">
          Taking you to change your password…
        </p>
      </main>
    );
  }
  return children;
}
