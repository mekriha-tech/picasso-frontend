// Artist tiers (picasso-backend#107): "master" or "emerging", set by the server (the admin's choice,
// else Master from 15 years practising). Emerging artists get no badge; the quality bar is the same.
export const MASTER = "master";
export const EMERGING = "emerging";
export const isMaster = (artistOrWork) => (artistOrWork?.tier ?? artistOrWork?.artist?.tier) === MASTER;

export const TIERS = [
  { value: MASTER, label: "Master Artists" },
  { value: EMERGING, label: "Emerging Artists" },
];
export const tierLabel = (value) => TIERS.find((t) => t.value === value)?.label;
export const validTier = (value) => (value === MASTER || value === EMERGING ? value : "");

export const UNDER_PRICE = 25000; // the "Under ₹25,000" quick filter, for signed-in buyers
export const TRUST_LINE =
  "Every artist and artwork is reviewed by Canvico. A signed certificate of authenticity comes with each painting.";
