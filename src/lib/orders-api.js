import { authedRequest } from "./auth-api";

// Every call the buying flow makes to the backend. The contract (picasso-backend, in progress):
//   POST /artworks/{id}/purchase  -> { order, razorpay: { key_id, order_id, amount, currency } }
//   POST /orders/{id}/pay         -> the order, once Razorpay Checkout has succeeded
//   GET  /me/orders, GET /me/orders/{id}, GET /studio/orders
// Money is a string ("16000.00"); razorpay.amount is in paise, as Razorpay wants it.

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

export const listMyOrders = () => authedRequest("/api/v1/me/orders", { method: "GET" });
export const getMyOrder = (id) => authedRequest(`/api/v1/me/orders/${encodeURIComponent(id)}`, { method: "GET" });
export const listStudioOrders = () => authedRequest("/api/v1/studio/orders", { method: "GET" });
