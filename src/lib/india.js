// Delivery is within India only (shipping is included in the price).
export const STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

// A PIN code is 6 digits and never starts with 0.
export const isPincode = (value) => /^[1-9]\d{5}$/.test(value);

// Phone: digits with an optional +91 / 91 / 0 in front; what is sent is the cleaned number.
export function cleanPhone(value) {
  const digits = String(value).replace(/[\s\-()]/g, "");
  const m = digits.match(/^(?:\+91|91|0)?(\d{10})$/);
  return m ? m[1] : null;
}
