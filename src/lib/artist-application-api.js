import { authedRequest } from "./auth-api";

// The artist request ("application") calls, per picasso-backend#78 (docs/API_REFERENCE.md).
//   GET  /me/artist-application         the caller's open application, 404 when there is none
//   POST /me/artist-application         save the draft: { full_name, phone, contact_email, ... }
//   POST /me/artist-application/submit  send it for review
// Works (0 to 2) need a photo URL the backend does not let a non-artist upload yet, so this form
// does not offer them (see the PR).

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
