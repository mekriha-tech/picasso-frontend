import { authedRequest } from "./auth-api";

// The wishlist (picasso-backend#79, docs/API_REFERENCE.md "Wishlist"). Both calls are idempotent.
//   POST   /me/wishlist/{artwork_id}  200 { artwork_id, in_wishlist: true }; 404 "Artwork not found";
//                                     409 "Your wishlist is full" (500 works)
//   DELETE /me/wishlist/{artwork_id}  204, never 404
//   GET    /me/wishlist?limit=&cursor= { items: artwork cards, next_cursor }, newest added first
// `in_wishlist` is also on every artwork card the catalogue sends to a signed-in viewer.

const one = (id) => `/api/v1/me/wishlist/${encodeURIComponent(id)}`;

export const addToWishlist = (artworkId) => authedRequest(one(artworkId), { body: {} });
export const removeFromWishlist = (artworkId) => authedRequest(one(artworkId), { method: "DELETE" });

export function listWishlist({ cursor, limit } = {}) {
  const search = new URLSearchParams();
  if (limit) search.set("limit", String(limit));
  if (cursor) search.set("cursor", cursor);
  const query = search.toString();
  return authedRequest(`/api/v1/me/wishlist${query ? `?${query}` : ""}`, { method: "GET" });
}
