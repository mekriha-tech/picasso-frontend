import { authedRequest } from "./auth-api";
import { uploadFile } from "./upload";

// Every call the artist studio makes to the backend lives here, so a contract change is a
// one-file fix. Source of truth: docs/openapi.json and API_REFERENCE.md in picasso-backend.

// --- My artist profile ----------------------------------------------------------------------
export const PROFILE_FIELDS = [
  "display_name",
  "primary_medium",
  "years_practising",
  "statement",
  "website_url",
  "instagram",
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
