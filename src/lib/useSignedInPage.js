"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadCurrentUser } from "./auth-api";
import { loginPath } from "./redirect";

// For a page only signed-in users have: true once it may load its data; signed-out visitors go to
// log in and come back to the same address (query included).
export default function useSignedInPage(path) {
  const router = useRouter();
  const [known, setKnown] = useState(false);
  useEffect(() => {
    let live = true;
    loadCurrentUser()
      .then((user) => {
        if (!live) return;
        if (user) setKnown(true);
        else router.replace(loginPath(`${path}${window.location.search}`));
      })
      .catch(() => live && setKnown(true)); // can't tell: let the API answer
    return () => {
      live = false;
    };
  }, [router, path]);
  return known;
}
