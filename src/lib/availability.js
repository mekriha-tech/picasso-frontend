// Whether a work can still be bought. Reads both `sold` and `status`: a work marked sold in the
// admin panel can arrive as status "sold" with sold: false (picasso-backend#63).
export function unavailableLabel(artwork) {
  if (artwork.sold === true || artwork.status === "sold") return "Sold";
  if (artwork.status === "reserved") return "Reserved";
  return null;
}
