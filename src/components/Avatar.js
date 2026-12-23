"use client";

import { useState } from "react";
import { PROTECT_CLASS, protectProps } from "@/lib/protect";

function initials(name) {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

// Round artist photo. With no photo (null avatar_url) or a broken URL it shows the artist's
// initials instead. Pass `decorative` when the name is printed right next to it.
export default function Avatar({ src, name, size = 40, decorative = false, className = "" }) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, fontSize: Math.max(11, Math.round(size / 2.6)) };
  if (!src || failed) {
    return (
      <span
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : `${name ?? "Artist"} (no photo yet)`}
        aria-hidden={decorative ? true : undefined}
        style={style}
        data-testid="avatar-placeholder"
        className={`inline-flex shrink-0 select-none items-center justify-center rounded-full bg-muted font-medium text-muted-foreground ${className}`}
      >
        {initials(name) || "?"}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={decorative ? "" : (name ?? "Artist")}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      onError={() => setFailed(true)}
      {...protectProps}
      className={`shrink-0 rounded-full object-cover ${PROTECT_CLASS} ${className}`}
    />
  );
}
