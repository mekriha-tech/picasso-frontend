import { authedRequest } from "./auth-api";

// Every call the buying flow makes to the backend (picasso-backend#74, docs/API_REFERENCE.md):
//   POST /artworks/{id}/purchase  -> { order, razorpay: { key_id, order_id, amount, currency } }
//   POST /orders/{id}/pay         -> { order, state: "paid" | "pending" } (202 while not yet captured)
//   GET  /me/orders, GET /me/orders/{id}, GET /studio/orders  (lists: { items, next_cursor })
// Money is a string ("16000.00"); razorpay.amount is an integer in paise, as Razorpay wants it.

export function purchaseArtwork(artworkId, shipping) {
  return authedRequest(`/api/v1/artworks/${encodeURIComponent(artworkId)}/purchase`, { body: shipping });
}

// payment: { razorpay_payment_id, razorpay_order_id, razorpay_signature }, passed straight on.
export function payOrder(orderId, payment) {
  return authedRequest(`/api/v1/orders/${encodeURIComponent(orderId)}/pay`, {
    body: {
      razorpay_payment_id: payment.razorpay_payment_id,
      razorpay_order_id: payment.razorpay_order_id,
      razorpay_signature: payment.razorpay_signature,
    },
  });
}

function withPaging(path, { cursor, limit } = {}) {
  const search = new URLSearchParams();
  if (limit) search.set("limit", String(limit));
  if (cursor) search.set("cursor", cursor);
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export const listMyOrders = (paging) => authedRequest(withPaging("/api/v1/me/orders", paging), { method: "GET" });
export const getMyOrder = (id) => authedRequest(`/api/v1/me/orders/${encodeURIComponent(id)}`, { method: "GET" });
export const listStudioOrders = (paging) =>
  authedRequest(withPaging("/api/v1/studio/orders", paging), { method: "GET" });
