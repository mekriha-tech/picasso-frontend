import { authedRequest } from "./auth-api";
import { uploadFile } from "./upload";

// The artist request ("application") calls, per picasso-backend#78 (docs/API_REFERENCE.md).
//   GET  /me/artist-application         the caller's open application, 404 when there is none
//   POST /me/artist-application         save the draft: { full_name, phone, contact_email, ... }
//   POST /me/artist-application/submit  send it for review
// Up to two works (slots 0 and 1), picasso-backend#81; only while the application is a draft:
//   POST   /me/artist-application/works/{slot}/image  multipart "file" -> { image_url, preview_url, ... }
//   PUT    /me/artist-application/works/{slot}        { title } (without image_url: keeps the photo)
//   DELETE /me/artist-application/works/{slot}/image  removes the photo and with it the work

// null when there is no open application (the API answers 404 "No application yet").
export async function getMyApplication() {
  try {
    return await authedRequest("/api/v1/me/artist-application", { method: "GET" });
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
}

export const saveApplication = (values) => authedRequest("/api/v1/me/artist-application", { body: values });
export const submitApplication = () => authedRequest("/api/v1/me/artist-application/submit", {});

const work = (slot) => `/api/v1/me/artist-application/works/${slot}`;
export const uploadWorkPhoto = (slot, file, { onProgress } = {}) =>
  uploadFile(`${work(slot)}/image`, { method: "POST", file, onProgress });
export const saveWork = (slot, values) => authedRequest(work(slot), { method: "PUT", body: values });
export const removeWorkPhoto = (slot) => authedRequest(`${work(slot)}/image`, { method: "DELETE" });
