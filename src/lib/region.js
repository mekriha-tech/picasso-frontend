// Is the visitor outside India, and which currency would they like an estimate in? The country the
// visitor's IP address is in comes first when it is known (see ipCountry in Price.js), then the browser's
// time zone and language. Only estimates and the order of
// the buy actions depend on it: rupees stay the real price (frontend#95).
export const CURRENCIES = ["USD", "EUR", "GBP", "AED", "SAR", "QAR", "KWD", "SGD", "AUD", "NZD", "CAD", "JPY", "HKD", "MYR", "CHF"];
export const RUPEES = "INR"; // as a choice: show no estimate

const ZONES = {
  GB: ["Europe/London"], IE: ["Europe/Dublin"], FR: ["Europe/Paris"], DE: ["Europe/Berlin"], ES: ["Europe/Madrid"],
  IT: ["Europe/Rome"], NL: ["Europe/Amsterdam"], BE: ["Europe/Brussels"], AT: ["Europe/Vienna"], PT: ["Europe/Lisbon"],
  CH: ["Europe/Zurich"], AE: ["Asia/Dubai"], SA: ["Asia/Riyadh"], QA: ["Asia/Qatar"], KW: ["Asia/Kuwait"],
  SG: ["Asia/Singapore"], JP: ["Asia/Tokyo"], HK: ["Asia/Hong_Kong"], MY: ["Asia/Kuala_Lumpur"], NZ: ["Pacific/Auckland"],
  US: ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles"],
  CA: ["America/Toronto", "America/Vancouver", "America/Edmonton", "America/Winnipeg", "America/Halifax"],
  AU: ["Australia/Sydney", "Australia/Melbourne", "Australia/Brisbane", "Australia/Perth", "Australia/Adelaide"],
};
const COUNTRY_OF_ZONE = Object.fromEntries(Object.entries(ZONES).flatMap(([country, zones]) => zones.map((z) => [z, country])));
const CURRENCY_OF = {
  US: "USD", GB: "GBP", AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD", SG: "SGD", AU: "AUD", NZ: "NZD", CA: "CAD",
  JP: "JPY", HK: "HKD", MY: "MYR", CH: "CHF", IE: "EUR", FR: "EUR", DE: "EUR", ES: "EUR", IT: "EUR", NL: "EUR",
  BE: "EUR", AT: "EUR", PT: "EUR", FI: "EUR", GR: "EUR", LU: "EUR", MT: "EUR", CY: "EUR", SK: "EUR", SI: "EUR",
  EE: "EUR", LV: "EUR", LT: "EUR", HR: "EUR",
};

function regionOf(languages) {
  for (const tag of languages ?? []) {
    try {
      const { region } = new Intl.Locale(tag);
      if (region && /^[A-Z]{2}$/.test(region)) return region;
    } catch {
      // Not a language tag.
    }
  }
  return null;
}

// The time zone says where someone is better than the language does (many in India use en-US).
// When neither says anything, assume India: the visitor then simply sees the normal page.
export function guessRegion({ timeZone, languages, country: known }) {
  // An IP country is the best evidence: a visitor on a VPN or travelling is there, whatever their
  // browser says.
  if (/^[A-Z]{2}$/.test(known ?? "")) {
    if (known === "IN") return { india: true, country: "IN", currency: RUPEES };
    return { india: false, country: known, currency: CURRENCY_OF[known] ?? "USD" };
  }
  const locale = regionOf(languages);
  const noZone = !timeZone || /^(UTC$|Etc\/)/.test(timeZone);
  if (/^Asia\/(Kolkata|Calcutta)$/.test(timeZone) || (noZone && (!locale || locale === "IN"))) {
    return { india: true, country: "IN", currency: RUPEES };
  }
  const country = COUNTRY_OF_ZONE[timeZone] ?? (locale === "IN" ? null : locale);
  const currency = CURRENCY_OF[country] ?? (timeZone?.startsWith("Europe/") ? "EUR" : "USD");
  return { india: false, country, currency };
}
