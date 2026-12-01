import { authedRequest } from "./auth-api";
import { uploadFile } from "./upload";

// Every call the artist studio makes to the backend lives here, so a contract change is a
// one-file fix. Contract: picasso-backend#41 (profile) and #42 (artworks); once merged the
// source of truth is docs/openapi.json in picasso-backend.

// --- My artist profile (picasso-backend#41) -------------------------------------------------
// TODO(picasso-backend#41): confirm field names against docs/openapi.json. The public artist API
// calls the website `website_url`; the issue text says "website". Both are read, `website_url`
// is written.
export const PROFILE_FIELDS = [
  "display_name",
  "primary_medium",
  "years_practising",
  "statement",
  "website_url",
  "instagram",
  "location",
];

export function normalizeProfile(raw) {
  if (!raw) return raw;
  return { ...raw, website_url: raw.website_url ?? raw.website ?? null };
}

export async function getMyProfile() {
  return normalizeProfile(await authedRequest("/api/v1/me/artist-profile", { method: "GET" }));
}

export async function updateMyProfile(values) {
  const body = {};
  for (const key of PROFILE_FIELDS) if (key in values) body[key] = values[key];
  return normalizeProfile(await authedRequest("/api/v1/me/artist-profile", { method: "PATCH", body }));
}

// Resolves to the updated profile (with the new avatar_url).
export async function uploadMyPhoto(file, { onProgress, signal } = {}) {
  const res = await uploadFile("/api/v1/me/artist-profile/photo", { method: "PUT", file, onProgress, signal });
  // If the API answers with something other than the profile (or without avatar_url), re-read it.
  return res?.avatar_url ? normalizeProfile(res) : getMyProfile();
}
