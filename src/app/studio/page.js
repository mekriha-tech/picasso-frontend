"use client";

import Link from "next/link";
import { useStudioUser } from "@/components/studio/StudioShell";

// TODO(picasso-backend#42): show the overview counts (GET /studio/overview) here; that lands
// with the artworks issue. Until then: a welcome and links.
export default function StudioOverviewPage() {
  const user = useStudioUser();
  const first = (user.full_name || "").split(" ")[0];
  return (
    <div className="rounded-2xl bg-card p-6 sm:p-8">
      <h1 className="text-2xl font-medium tracking-tight">{first ? `Welcome, ${first}` : "Welcome to your studio"}</h1>
      <p className="mt-2 text-muted-foreground">Manage how you appear on Picasso.</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        <li>
          <Link href="/studio/profile" className="block rounded-lg border border-border p-4 hover:border-border-strong">
            <span className="font-medium">Your profile</span>
            <span className="mt-1 block text-sm text-muted-foreground">Photo, statement and links.</span>
          </Link>
        </li>
        <li>
          <span className="block rounded-lg border border-dashed border-border p-4 text-muted-foreground">
            <span className="font-medium">Your artworks</span>
            <span className="mt-1 block text-sm">Coming soon.</span>
          </span>
        </li>
      </ul>
    </div>
  );
}
