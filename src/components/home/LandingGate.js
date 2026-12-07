"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { hasSessionHint, loadCurrentUser, SESSION_HINT_KEYS } from "@/lib/auth-api";
import { DEFAULT_AFTER_LOGIN } from "@/lib/redirect";

// If the session cannot be checked in this long (or the app's script never loads), show the
// landing page rather than a spinner.
export const GIVE_UP_MS = 8000;

// Runs while the HTML is parsed, before the first paint, so a returning logged-in visitor does not
// see the landing page flash by. See next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md
export const PRE_PAINT = `try{var n=document.currentScript.parentNode;if(${JSON.stringify(SESSION_HINT_KEYS)}.some(function(k){return localStorage.getItem(k)!==null})){n.setAttribute("data-restoring","");setTimeout(function(){n.removeAttribute("data-restoring")},${GIVE_UP_MS})}}catch(e){}`;

// The server cannot know who is logged in (the refresh cookie is scoped to /api/v1/auth), so the
// public landing page is always rendered and the browser sends logged-in visitors on to /home.
// `data-restoring` is set on the DOM directly, never through React, so hydration leaves it alone.
export default function LandingGate({ children }) {
  const router = useRouter();
  const ref = useRef(null);

  // Before paint on client-side navigations to "/", where the inline script does not run.
  useLayoutEffect(() => {
    if (hasSessionHint()) ref.current.setAttribute("data-restoring", "");
  }, []);

  useEffect(() => {
    if (!hasSessionHint()) return undefined;
    let live = true;
    const node = ref.current;
    const show = () => node.removeAttribute("data-restoring");
    const timer = setTimeout(show, GIVE_UP_MS);
    loadCurrentUser()
      .then((user) => {
        if (!live) return;
        // An expired session (now cleared) or an offline visitor stays on the landing page.
        if (!user) show();
        // A temporary password is handled by SessionGuard, which sends them to change it.
        else if (!user.must_change_password) router.replace(DEFAULT_AFTER_LOGIN);
      })
      .catch(() => live && show());
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [router]);

  return (
    <div ref={ref} suppressHydrationWarning className="group/landing">
      <script
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: PRE_PAINT }}
      />
      <p role="status" className="hidden min-h-screen items-center justify-center text-muted-foreground group-data-restoring/landing:flex">
        Loading…
      </p>
      <div className="group-data-restoring/landing:hidden">{children}</div>
    </div>
  );
}
