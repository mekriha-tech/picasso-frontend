import { CURRENCIES } from "./region";

// Rupee exchange rates for the price estimates, fetched by our server and cached for a day, so the
// service never hears from a visitor. open.er-api.com needs no key; its terms
// (exchangerate-api.com/terms) ask for a credit link where rates are shown and forbid redistributing
// them as data, so only the currencies we offer go into our own pages and there is no rates endpoint.
export async function getRates() {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/INR", {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.result !== "success" || data.base_code !== "INR") return null;
    const rates = Object.fromEntries(CURRENCIES.filter((c) => data.rates?.[c] > 0).map((c) => [c, data.rates[c]]));
    return Object.keys(rates).length ? rates : null;
  } catch {
    return null; // Rupees only.
  }
}
