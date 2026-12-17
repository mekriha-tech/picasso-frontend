"use client";

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { CURRENCIES, RUPEES, guessRegion } from "@/lib/region";

const KEY = "canvico_currency";
const COUNTRY_KEY = "canvico_ip_country"; // { c: "JP", t: time } from the IP lookup
const COUNTRY_TTL = 24 * 60 * 60 * 1000;
const TRACE = "https://www.cloudflare.com/cdn-cgi/trace"; // answers with loc=<country of the caller's IP>
const CHANGED = "currency:changed";
const Rates = createContext({ rates: null, showing: null });

function stored() {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === RUPEES || CURRENCIES.includes(value) ? value : null;
  } catch {
    return null;
  }
}

// The country the visitor's IP is in, as last looked up (null until then).
function ipCountry() {
  try {
    const { c } = JSON.parse(window.localStorage.getItem(COUNTRY_KEY) ?? "null") ?? {};
    return /^[A-Z]{2}$/.test(c ?? "") ? c : null;
  } catch {
    return null;
  }
}

function lookedUpRecently() {
  try {
    const { t } = JSON.parse(window.localStorage.getItem(COUNTRY_KEY) ?? "null") ?? {};
    return Number.isFinite(t) && Date.now() - t < COUNTRY_TTL;
  } catch {
    return false;
  }
}

// Asks once a day. Only the visitor's own IP address reaches the lookup service, from their browser;
// nothing about the visitor or the page is sent. Without an answer the time zone and language decide.
async function lookUpCountry() {
  if (lookedUpRecently()) return;
  try {
    const res = await fetch(TRACE, { credentials: "omit", cache: "no-store" });
    const loc = /^loc=([A-Z]{2})$/m.exec(await res.text())?.[1];
    if (!res.ok || !loc || loc === "XX" || loc === "T1") return; // unknown or anonymised
    window.localStorage.setItem(COUNTRY_KEY, JSON.stringify({ c: loc, t: Date.now() }));
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Offline, blocked or no storage: keep the guess.
  }
}

function subscribe(onChange) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// A string, so React can tell whether it changed.
function snapshot() {
  const { india, country, currency } = guessRegion({
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    languages: navigator.languages,
    country: ipCountry(),
  });
  return [india ? "in" : "out", country ?? "", stored() ?? currency].join("|");
}

// null on the server and until hydrated, so what search engines index stays in rupees.
export function useRegion() {
  const value = useSyncExternalStore(subscribe, snapshot, () => null);
  if (!value) return null;
  const [where, country, currency] = value.split("|");
  return { india: where === "in", country: country || null, currency };
}

export function chooseCurrency(currency) {
  try {
    window.localStorage.setItem(KEY, currency);
  } catch {
    // Private browsing: the choice cannot be remembered.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export default function PriceProvider({ rates, children }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    lookUpCountry();
  }, []);
  const showing = useCallback(() => {
    setShown((n) => n + 1);
    return () => setShown((n) => n - 1);
  }, []);
  return (
    <Rates value={{ rates, showing }}>
      {children}
      {/* The rate service asks for this credit wherever its rates are shown. */}
      {shown > 0 && (
        <p className="px-6 pb-4 text-center text-xs text-muted-foreground">
          Price estimates:{" "}
          <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="underline">
            Rates By Exchange Rate API
          </a>
        </p>
      )}
    </Rates>
  );
}

// "about US$590" beside a rupee price, for visitors outside India. Nothing otherwise.
export function Estimate({ amount, className }) {
  const { rates, showing } = useContext(Rates);
  const region = useRegion();
  // No estimate in rupees ("Rupees only", and the default in India); any other chosen currency gets one.
  const rate = region && region.currency !== RUPEES ? rates?.[region.currency] : null;
  const value = Number(amount) * rate;
  const show = Number.isFinite(value) && value > 0;

  useEffect(() => (show ? showing?.() : undefined), [show, showing]);

  if (!show) return null;
  const text = new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: region.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
  return <span className={className}>about {text}</span>;
}

// Under the price on an artwork page: what is really charged, and which currency to estimate in.
export function CurrencyChoice() {
  const { rates } = useContext(Rates);
  const region = useRegion();
  if (!rates || !region) return null; // not on the server, so search engines see rupees only
  return (
    <div className="mt-1 text-sm text-muted-foreground">
      <p>The price in rupees (₹) is what you are charged. Estimates are approximate.</p>
      <label className="flex min-h-11 items-center gap-2">
        Show estimates in
        <select
          value={region.currency}
          onChange={(e) => chooseCurrency(e.target.value)}
          className="min-h-11 rounded-md border border-border bg-background px-2 text-foreground"
        >
          {CURRENCIES.filter((c) => rates[c]).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
          <option value={RUPEES}>Rupees only</option>
        </select>
      </label>
    </div>
  );
}
