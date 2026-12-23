"use client";

import { useState } from "react";
import { PROTECT_CLASS, protectProps } from "@/lib/protect";

// Plain <img> rather than next/image: artwork URLs come from arbitrary hosts. Falls back to a
// neutral placeholder when the URL is missing or fails to load.
// The caller chooses the fit (object-cover for cropped cards, object-contain to show the whole
// image); `fallbackClassName` sizes the placeholder when there is no usable image.
// `eager` is for the main image of a page (it is what the visitor came for): no lazy loading.
export default function ArtImage({ src, alt, className = "", fallbackClassName = "", eager = false }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-muted text-xs text-muted-foreground ${className} ${fallbackClassName}`}
      >
        Image coming soon
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailed(true)}
      {...protectProps}
      className={`${className} ${PROTECT_CLASS}`}
    />
  );
}
