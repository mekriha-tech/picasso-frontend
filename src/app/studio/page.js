"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/studio/StatusBadge";
import { useStudioUser } from "@/components/studio/StudioShell";
import { LISTING_LABELS, STATUS_LABELS } from "@/lib/artwork-status";
import { getStudioOverview } from "@/lib/studio-api";

// TODO(picasso-backend#42): the overview shape is not final (reconcile with docs/openapi.json).
// Read the likely names and show nothing rather than guess when they are absent.
export function readOverview(raw) {
  const counts = (...candidates) => candidates.find((c) => c && typeof c === "object" && !Array.isArray(c)) ?? {};
  return {
    byStatus: counts(raw?.by_status, raw?.status_counts, raw?.counts?.by_status),
    byListing: counts(raw?.by_listing_type, raw?.listing_type_counts, raw?.counts?.by_listing_type),
    recent: (raw?.recent ?? raw?.recent_artworks ?? []).slice(0, 5),
  };
}

function Counts({ title, data, labels }) {
  const entries = Object.entries(data);
  if (!entries.length) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-2 text-sm font-medium text-muted-foreground">{title}</h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {entries.map(([key, n]) => (
          <div key={key} className="rounded-lg border border-border p-3">
            <dt className="text-sm text-muted-foreground">{labels[key] ?? key}</dt>
            <dd className="text-2xl font-medium">{n}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function StudioOverviewPage() {
  const user = useStudioUser();
  const first = (user.full_name || "").split(" ")[0];
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    let live = true;
    // Optional extra: if it fails, the welcome and links still work.
    getStudioOverview()
      .then((raw) => live && setOverview(readOverview(raw)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const card = "block rounded-lg border border-border p-4 hover:border-border-strong";
  return (
    <div className="space-y-6 rounded-2xl bg-card p-5 sm:p-8">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">{first ? `Welcome, ${first}` : "Welcome to your studio"}</h1>
        <p className="mt-2 text-muted-foreground">Manage your artworks and how you appear on Picasso.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        <li>
          <Link href="/studio/artworks" className={card}>
            <span className="font-medium">Your artworks</span>
            <span className="mt-1 block text-sm text-muted-foreground">Add, edit and publish.</span>
          </Link>
        </li>
        <li>
          <Link href="/studio/profile" className={card}>
            <span className="font-medium">Your profile</span>
            <span className="mt-1 block text-sm text-muted-foreground">Photo, statement and links.</span>
          </Link>
        </li>
      </ul>
      {overview && (
        <>
          <Counts title="By status" data={overview.byStatus} labels={STATUS_LABELS} />
          <Counts title="By listing type" data={overview.byListing} labels={LISTING_LABELS} />
          {overview.recent.length > 0 && (
            <section aria-label="Recent artworks">
              <h2 className="mb-2 text-sm font-medium text-muted-foreground">Recent artworks</h2>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {overview.recent.map((a) => (
                  <li key={a.id}>
                    <Link href={`/studio/artworks/${a.id}`} className="flex min-h-11 items-center justify-between gap-3 px-3 py-2">
                      <span className="min-w-0 truncate">{a.title}</span>
                      <StatusBadge status={a.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
