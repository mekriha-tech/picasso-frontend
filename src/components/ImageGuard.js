"use client";

import { useEffect } from "react";

// A safety net for the no-save measures in src/lib/protect.js: whatever picture a page shows, even
// one added later without those props, the right-click menu and dragging are cancelled on it.
// Only pictures: right-click and selection on text and links are left alone.
const PICTURE = "img, picture";

export default function ImageGuard() {
  useEffect(() => {
    const block = (e) => {
      if (e.target instanceof Element && e.target.closest(PICTURE)) e.preventDefault();
    };
    document.addEventListener("contextmenu", block);
    document.addEventListener("dragstart", block);
    return () => {
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("dragstart", block);
    };
  }, []);
  return null;
}
