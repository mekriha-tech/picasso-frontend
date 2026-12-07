export const STATUS_LABELS = {
  draft: "Draft",
  published: "Published",
  unlisted: "Unlisted",
  reserved: "Reserved",
  sold: "Sold",
  removed: "Removed",
};

export const LISTING_LABELS = { sale: "For sale", display: "On display", auction: "Auction" };

// Types an artist may choose. `auction` is not offered until Phase 4.
export const LISTING_CHOICES = ["sale", "display"];

// Reserved and sold artworks cannot change title, price or listing type, or be deleted (the API
// answers 409). `sold: true` counts whatever the status says.
export const isLocked = (artwork) => Boolean(artwork?.sold) || artwork?.status === "reserved" || artwork?.status === "sold";

// Removed by a moderator: readable, but every change to it or its photos answers 409.
export const isRemoved = (artwork) => artwork?.status === "removed";

export const canPublish = (status) => status === "draft" || status === "unlisted";
export const canUnlist = (status) => status === "published";

// The publish rule (title, at least one image, year, medium) explained before the user tries.
// The server stays the authority; this only tells the artist what is missing.
export function publishChecklist(artwork, imageCount) {
  return [
    { key: "title", label: "A title", done: Boolean(artwork.title?.trim()) },
    { key: "image", label: "At least one photo", done: imageCount > 0 },
    { key: "year", label: "The year it was made", done: Boolean(artwork.year) },
    { key: "medium", label: "The medium", done: Boolean(artwork.medium?.trim()) },
  ];
}
