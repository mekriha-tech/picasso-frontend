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

// --- My artworks (picasso-backend#42) -------------------------------------------------------
// Money and centimetres are strings ("16000.00"); never convert them to floats.
// TODO(picasso-backend#49): GET /studio/artworks/{id} is not in the #42 scope; requested there.

export const ARTWORK_FIELDS = [
  "title",
  "description",
  "year",
  "medium",
  "dimensions",
  "width_cm",
  "height_cm",
  "category",
  "listing_type",
  "price",
];

const unwrapList = (res) => (Array.isArray(res) ? res : (res?.items ?? []));

export async function getStudioOverview() {
  // TODO(picasso-backend#42): shape not final; the page reads it defensively.
  return authedRequest("/api/v1/studio/overview", { method: "GET" });
}

export async function listMyArtworks({ listingType } = {}) {
  const q = listingType ? `?listing_type=${encodeURIComponent(listingType)}` : "";
  return unwrapList(await authedRequest(`/api/v1/studio/artworks${q}`, { method: "GET" }));
}

export const getMyArtwork = (id) => authedRequest(`/api/v1/studio/artworks/${encodeURIComponent(id)}`, { method: "GET" });

function pick(values) {
  const body = {};
  for (const key of ARTWORK_FIELDS) if (key in values) body[key] = values[key];
  return body;
}

export const createMyArtwork = (values) =>
  authedRequest("/api/v1/studio/artworks", { method: "POST", body: pick(values) });

export const updateMyArtwork = (id, values) =>
  authedRequest(`/api/v1/studio/artworks/${encodeURIComponent(id)}`, { method: "PATCH", body: pick(values) });

export const publishMyArtwork = (id) =>
  authedRequest(`/api/v1/studio/artworks/${encodeURIComponent(id)}/publish`, { method: "POST" });

export const unlistMyArtwork = (id) =>
  authedRequest(`/api/v1/studio/artworks/${encodeURIComponent(id)}/unlist`, { method: "POST" });

export const deleteMyArtwork = (id) =>
  authedRequest(`/api/v1/studio/artworks/${encodeURIComponent(id)}`, { method: "DELETE" });

const imagesPath = (id) => `/api/v1/studio/artworks/${encodeURIComponent(id)}/images`;

export async function listMyImages(id) {
  return unwrapList(await authedRequest(imagesPath(id), { method: "GET" }));
}

// One file per request, so a failing file never blocks the rest of a batch.
export const uploadMyImage = (id, file, { onProgress, signal } = {}) =>
  uploadFile(imagesPath(id), { method: "POST", file, onProgress, signal });

export const reorderMyImages = (id, imageIds) =>
  authedRequest(`${imagesPath(id)}/order`, { method: "PUT", body: { image_ids: imageIds } });

export const setMyPrimaryImage = (id, imageId) =>
  authedRequest(`${imagesPath(id)}/${encodeURIComponent(imageId)}/primary`, { method: "POST" });

export const deleteMyImage = (id, imageId) =>
  authedRequest(`${imagesPath(id)}/${encodeURIComponent(imageId)}`, { method: "DELETE" });
