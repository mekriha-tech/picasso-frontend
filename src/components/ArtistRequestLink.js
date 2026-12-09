"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadCurrentUser } from "@/lib/auth-api";

// A small, quiet footer link for signed-in collectors. Artists and admins never see it, and
// neither do visitors. Uses the cached user, so it adds no request of its own.
export default function ArtistRequestLink({ className = "" }) {
  const [user, setUser] = useState(null);
  useEffect(() => {
    let live = true;
    loadCurrentUser()
      .then((me) => live && setUser(me))
      .catch(() => {
        // Offline or expired session: no link.
      });
    return () => {
      live = false;
    };
  }, []);
  if (!user || user.is_admin || user.artist_profile_id) return null;
  return (
    <Link href="/become-an-artist" className={`underline underline-offset-2 hover:text-foreground ${className}`}>
      Request for Artist profile
    </Link>
  );
}
