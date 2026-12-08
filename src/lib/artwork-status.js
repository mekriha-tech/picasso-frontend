export const STATUS_LABELS = {
  draft: "Draft",
  pending_review: "In review",
  published: "Published",
  unlisted: "Unlisted",
  reserved: "Reserved",
  sold: "Sold",
  removed: "Removed",
};

export const LISTING_LABELS = { sale: "For sale", display: "On display", auction: "Auction" };

// Listing types that exist today (Picasso sets them). `auction` is not built until Phase 4.
export const LISTING_CHOICES = ["sale", "display"];

// Only a backend with artwork review (picasso-backend#59) sends `approved`. Without it the studio
// keeps the direct publish flow, so this build works against both. Remove once #62 is deployed.
export const hasReview = (artwork) => typeof artwork?.approved === "boolean";

// What the artist may change. `fields`: "all", "not-title", "description" or "none". The *Why
// strings are the API's own 409 copy, shown before the artist runs into it.
export function permissions(artwork) {
  const open = { fields: "all", photos: true, canDelete: true, fieldsWhy: null, photosWhy: null, deleteWhy: null };
  if (!artwork) return open;

  if (!hasReview(artwork)) {
    // Reserved and sold works cannot change title or be deleted. `sold: true` counts whatever the
    // status says.
    if (!artwork.sold && artwork.status !== "reserved" && artwork.status !== "sold") return open;
    const state = artwork.sold ? "sold" : STATUS_LABELS[artwork.status].toLowerCase();
    return {
      ...open,
      fields: "not-title",
      canDelete: false,
      fieldsWhy: `This artwork is ${state}, so its title can no longer be changed. You can still edit the other details.`,
      deleteWhy: `This artwork is ${state}. A buyer is involved, so it can't be deleted.`,
    };
  }

  const pending = artwork.status === "pending_review";
  const waiting = "This artwork is waiting for review, so it can't be changed. Withdraw it first to make changes.";
  if (!artwork.approved) {
    return pending ? { ...open, fields: "none", photos: false, fieldsWhy: waiting, photosWhy: waiting } : open;
  }
  return {
    fields: pending ? "none" : "description",
    photos: false,
    canDelete: false,
    fieldsWhy: pending
      ? waiting
      : "This artwork has been approved, so only its description can be changed. Contact us to change anything else.",
    photosWhy: "This artwork has been approved, so its photos can't be changed. Contact us to change them.",
    deleteWhy: "This artwork has been approved, so you can't delete it. Contact us to have it removed.",
  };
}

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
