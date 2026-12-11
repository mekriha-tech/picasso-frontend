"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { initSession } from "@/lib/auth-api";
import { errorMessage } from "@/lib/errors";
import { loginPath } from "@/lib/redirect";
import { addToWishlist, removeFromWishlist } from "@/lib/wishlist-api";

// The wishlist heart. One concept: a filled heart means the work is on the signed-in viewer's
// wishlist. Toggles at once and rolls back, with a short quiet message, if the call fails.
// Logged out: goes to login and comes back to this page afterwards.
//   variant "heart": the round icon on a card.  variant "pill": a labelled button (artwork page).
//   onChange(artwork, on): called after a toggle sticks (the wishlist tab drops un-hearted works).
//   onError(message): a card passes this to show the message in its own layout; without it the
//   message appears right under the button.
export default function WishlistButton({ artwork, variant = "heart", className = "", onChange, onError }) {
  const router = useRouter();
  const pathname = usePathname();
  const [on, setOn] = useState(Boolean(artwork.in_wishlist));
  const [error, setError] = useState("");
  const busy = useRef(false);

  // The catalogue answer can arrive after first render (or a refetch); follow it when idle.
  useEffect(() => {
    if (!busy.current) setOn(Boolean(artwork.in_wishlist));
  }, [artwork.in_wishlist]);

  async function toggle() {
    if (busy.current) return;
    busy.current = true;
    setError("");
    onError?.("");
    try {
      if (!(await initSession())) {
        router.push(loginPath(pathname));
        return;
      }
      const next = !on;
      setOn(next); // optimistic
      try {
        await (next ? addToWishlist(artwork.id) : removeFromWishlist(artwork.id));
        onChange?.(artwork, next);
      } catch (err) {
        setOn(!next); // roll back
        const message =
          err?.status === 409 || err?.status === 404 ? errorMessage(err) : "Couldn’t update your wishlist. Please try again.";
        if (onError) onError(message);
        else setError(message);
      }
    } finally {
      busy.current = false;
    }
  }

  const label = on ? "Remove from wishlist" : "Add to wishlist";
  const note = error && (
    <p role="status" className="mt-1 text-xs text-muted-foreground">
      {error}
    </p>
  );

  if (variant === "pill") {
    return (
      <div>
        <button
          type="button"
          onClick={toggle}
          aria-pressed={on}
          className={`flex min-h-11 items-center gap-2 rounded-full border px-5 py-2 text-sm ${on ? "border-brand text-brand" : "border-border-strong"} ${className}`}
        >
          <span aria-hidden>{on ? "♥" : "♡"}</span>
          {label}
        </button>
        {note}
      </div>
    );
  }
  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        className={`flex h-9 w-9 items-center justify-center rounded-full text-base outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          on ? "bg-brand text-brand-foreground" : "bg-border-strong/60"
        } ${className}`}
      >
        <span className="sr-only">{label}</span>
        <span aria-hidden>{on ? "♥" : "♡"}</span>
      </button>
      {note}
    </div>
  );
}
