"use client";

import { useEffect } from "react";
import { loadCurrentUser } from "./auth-api";

const MIN_GAP_MS = 15000;

// Re-reads the signed-in user when the tab regains focus, so changes made elsewhere show up
// without a re-login (for example an admin approving an artist request: the next /auth/me then
// says the user is an artist). Calls setUser with the fresh user; failures are ignored.
export default function useFreshUser(setUser, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    let last = Date.now();
    let live = true;
    const refresh = () => {
      if (document.visibilityState === "hidden" || Date.now() - last < MIN_GAP_MS) return;
      last = Date.now();
      loadCurrentUser({ force: true })
        .then((me) => live && me && setUser(me))
        .catch(() => {
          // Offline or expired session: keep what is shown.
        });
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [setUser, enabled]);
}
