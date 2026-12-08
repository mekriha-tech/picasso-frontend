import { LISTING_LABELS, STATUS_LABELS } from "@/lib/artwork-status";

const TONES = {
  draft: "bg-muted text-muted-foreground",
  pending_review: "bg-chart-4/20 text-foreground",
  published: "bg-chart-2/15 text-foreground",
  unlisted: "bg-muted text-foreground",
  reserved: "bg-chart-5/20 text-foreground",
  sold: "bg-brand/10 text-brand",
};

export function StatusBadge({ status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[status] ?? TONES.draft}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function ListingBadge({ type }) {
  return (
    <span className="inline-block rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
      {LISTING_LABELS[type] ?? type}
    </span>
  );
}
