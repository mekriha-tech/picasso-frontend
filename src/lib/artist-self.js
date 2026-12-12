import { getMyProfile, getStudioOverview } from "./studio-api";

// What a signed-in artist's own account says about them. The API has no "is this mine" flag, so
// ownership is their profile slug against the artwork's artist slug.

// An artist is public only once a work of theirs has been approved (published, reserved or sold);
// until then /artists/<slug> is a 404 (picasso-backend#86).
export const hasPublicWork = (byStatus) => ["published", "reserved", "sold"].some((s) => byStatus?.[s] > 0);

// Their public slug, or null while there is no public page to link to. Rejects if it cannot be told.
export async function getMyPublicSlug() {
  const [profile, overview] = await Promise.all([getMyProfile(), getStudioOverview()]);
  return hasPublicWork(overview.by_status) ? profile.slug : null;
}

export async function isOwnArtwork(user, artwork) {
  if (!user?.artist_profile_id || !artwork?.artist?.slug) return false;
  const profile = await getMyProfile();
  return profile.slug === artwork.artist.slug;
}
