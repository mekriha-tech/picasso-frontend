import { formatINR } from "./format";

// Plain words for an order's status. Unknown values from a newer backend still read sensibly.
const LABELS = {
  pending: "Awaiting payment",
  pending_payment: "Awaiting payment",
  awaiting_payment: "Awaiting payment",
  paid: "Paid",
  fulfilled: "Fulfilled",
  shipped: "Fulfilled",
  delivered: "Fulfilled",
  cancelled: "Cancelled",
  canceled: "Cancelled",
  expired: "Cancelled",
  refunded: "Refunded",
};

export function orderStatusLabel(status) {
  const key = String(status ?? "").toLowerCase();
  if (LABELS[key]) return LABELS[key];
  const words = key.replace(/_/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Unknown";
}

export const isAwaitingPayment = (order) => orderStatusLabel(order?.status) === "Awaiting payment";

export function orderDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export const orderAmount = (order) => formatINR(order?.amount);

// The API may answer a bare list or { items }.
export const itemsOf = (page) => (Array.isArray(page) ? page : (page?.items ?? []));
export const cursorOf = (page) => (Array.isArray(page) ? null : (page?.next_cursor ?? null));
