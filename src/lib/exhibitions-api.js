import { authedRequest, initSession, request } from "./auth-api";

// The VR galleries ("exhibitions" in the API; picasso-backend#99, docs/API_REFERENCE.md).
//   GET /exhibitions        { items: [{ slug, title, description, cover_image_url, viewer_kind, locked }] }
//                           in display order; a guest has every gallery but the first locked
//   GET /exhibitions/{slug} the same plus vr_tour_url (vendor_embed) or artworks (first_party),
//                           both absent when locked
// A signed-in visitor sends the token (a bad or expired one is a 401). If it cannot be refreshed
// they get the guest view.
async function get(path) {
  if (await initSession()) {
    try {
      return await authedRequest(path, { method: "GET" });
    } catch (err) {
      if (err?.status !== 401) throw err;
    }
  }
  return request(path, { method: "GET" });
}

export const listExhibitions = () => get("/api/v1/exhibitions");
export const getExhibition = (slug) => get(`/api/v1/exhibitions/${encodeURIComponent(slug)}`);
