import { authedRequest } from "./auth-api";

// Overseas shipping quotes (picasso-backend#106, docs/API_REFERENCE.md "Overseas shipping quotes").
// A buyer outside India asks for a quote per artwork, the owner prices the shipping, the buyer pays
// the total in rupees. Errors are { detail: "<copy>" }: show them as they are.
//   POST /me/shipping-quotes            { artwork_id, shipping_name, shipping_phone, address } 201 | 200 same open quote
//   GET  /me/shipping-quotes?cursor=    { items: [Quote], next_cursor }
//   POST /me/shipping-quotes/{id}/cancel -> the Quote, status "cancelled"
//   POST /me/shipping-quotes/{id}/order { accept_duties: true } -> { order, razorpay } as POST /artworks/{id}/purchase
// Quote: { id, status: requested|quoted|declined|expired|closed|cancelled|paid, artwork, shipping_name,
//   shipping_phone, address: { line1, line2, city, state, postal_code, country }, currency,
//   artwork_price, shipping_amount, total, note, decline_reason, quoted_at, expires_at, created_at, order_id }
// The prices, note and dates are null until the quote is ready.

export const requestQuote = (body) => authedRequest("/api/v1/me/shipping-quotes", { body });

export function listQuotes({ cursor } = {}) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return authedRequest(`/api/v1/me/shipping-quotes${query}`, { method: "GET" });
}

// Cancels a waiting or quoted request (200 with the quote, status "cancelled"; again is a 200 too).
// 409 when its order awaits payment or it is already over: show the words as they are.
export const cancelQuote = (id) => authedRequest(`/api/v1/me/shipping-quotes/${encodeURIComponent(id)}/cancel`, {});

// The server uses the quoted total; no amount is sent. Calling it again while the order awaits
// payment returns that same order, which is how a closed payment window is resumed.
export const orderFromQuote = (id) =>
  authedRequest(`/api/v1/me/shipping-quotes/${encodeURIComponent(id)}/order`, { body: { accept_duties: true } });
