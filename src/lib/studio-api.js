import { authedRequest } from "./auth-api";
import { ApiError } from "./errors";
import { licenceBody } from "./licence";
import { uploadFile } from "./upload";

// Every call the artist studio makes to the backend lives here, so a contract change is a
// one-file fix. Source of truth: docs/openapi.json and API_REFERENCE.md in picasso-backend.

// --- My artist profile ----------------------------------------------------------------------
// The API also has website_url and instagram; the studio no longer edits them (frontend#52), and
// leaving them out of the PATCH keeps whatever is stored.
export const PROFILE_FIELDS = [
  "display_name",
  "primary_medium",
  "years_practising",
  "statement",
  "location",
];

export const getMyProfile = () => authedRequest("/api/v1/me/artist-profile", { method: "GET" });

export function updateMyProfile(values) {
  const body = {};
  for (const key of PROFILE_FIELDS) if (key in values) body[key] = values[key];
  return authedRequest("/api/v1/me/artist-profile", { method: "PATCH", body });
}

// The API answers { avatar_url }.
export const uploadMyPhoto = (file, { onProgress, signal } = {}) =>
  uploadFile("/api/v1/me/artist-profile/photo", { method: "PUT", file, onProgress, signal });

// --- My artworks ----------------------------------------------------------------------------
// Money and centimetres are strings ("16000.00"); never convert them to floats.

export const ARTWORK_FIELDS = [
  "title",
  "description",
  "year",
  "medium",
  "dimensions",
  "width_cm",
  "height_cm",
  "category",
];
// `price` and `listing_type` are set by Canvico: the studio only reads them.

const artworkPath = (id) => `/api/v1/studio/artworks/${encodeURIComponent(id)}`;

export const getStudioOverview = () => authedRequest("/api/v1/studio/overview", { method: "GET" });

// Paginated: resolves to { items, next_cursor }.
export function listMyArtworks({ listingType, cursor } = {}) {
  const search = new URLSearchParams();
  if (listingType) search.set("listing_type", listingType);
  if (cursor) search.set("cursor", cursor);
  const query = search.toString();
  return authedRequest(`/api/v1/studio/artworks${query ? `?${query}` : ""}`, { method: "GET" });
}

export const getMyArtwork = (id) => authedRequest(artworkPath(id), { method: "GET" });

function pick(values) {
  const body = {};
  for (const key of ARTWORK_FIELDS) if (key in values) body[key] = values[key];
  return body;
}

export const createMyArtwork = (values) =>
  authedRequest("/api/v1/studio/artworks", { method: "POST", body: pick(values) });

export const updateMyArtwork = (id, values) => authedRequest(artworkPath(id), { method: "PATCH", body: pick(values) });

export const publishMyArtwork = (id) => authedRequest(`${artworkPath(id)}/publish`, { method: "POST" });

export const submitMyArtwork = (id, licenceAccepted = false) =>
  authedRequest(`${artworkPath(id)}/submit`, { method: "POST", ...licenceBody(licenceAccepted) });

export const withdrawMyArtwork = (id) => authedRequest(`${artworkPath(id)}/withdraw`, { method: "POST" });

export const unlistMyArtwork = (id) => authedRequest(`${artworkPath(id)}/unlist`, { method: "POST" });

export const deleteMyArtwork = (id) => authedRequest(artworkPath(id), { method: "DELETE" });

const imagesPath = (id) => `${artworkPath(id)}/images`;

export const listMyImages = (id) => authedRequest(imagesPath(id), { method: "GET" });

// The endpoint takes repeated `files` parts and answers { uploaded, failed }. One file is sent
// per request so each has its own progress, and one failing never blocks the rest.
export async function uploadMyImage(id, file, { onProgress, signal } = {}) {
  const res = await uploadFile(imagesPath(id), { method: "POST", file, field: "files", onProgress, signal });
  const image = res?.uploaded?.[0];
  if (image) return image;
  const failure = res?.failed?.[0];
  throw new ApiError(failure?.status ?? 500, failure?.detail ?? null);
}

export const reorderMyImages = (id, imageIds) =>
  authedRequest(`${imagesPath(id)}/order`, { method: "PUT", body: { image_ids: imageIds } });

export const setMyPrimaryImage = (id, imageId) =>
  authedRequest(`${imagesPath(id)}/${encodeURIComponent(imageId)}/primary`, { method: "POST" });

export const deleteMyImage = (id, imageId) =>
  authedRequest(`${imagesPath(id)}/${encodeURIComponent(imageId)}`, { method: "DELETE" });
