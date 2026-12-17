import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import PriceProvider, { CurrencyChoice, Estimate } from "./Price";
import { guessRegion } from "@/lib/region";

const RATES = { USD: 0.0118, JPY: 1.8 };
const real = Intl.DateTimeFormat.prototype.resolvedOptions;

function visit({ timeZone = "Asia/Kolkata", trace } = {}) {
  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(function () {
    return { ...real.call(this), timeZone };
  });
  const fetch = vi.fn(async () => {
    if (trace instanceof Error) throw trace;
    return { ok: true, text: async () => trace };
  });
  vi.stubGlobal("fetch", fetch);
  render(
    <PriceProvider rates={RATES}>
      <Estimate amount="50000" />
      <CurrencyChoice />
    </PriceProvider>,
  );
  return fetch;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("the visitor's country from their IP", () => {
  it("wins over an Indian time zone (a VPN in Tokyo)", async () => {
    visit({ trace: "fl=1\nip=1.2.3.4\nloc=JP\nhttp=http/2\n" });
    expect(await screen.findByText("about JP¥90,000")).toBeInTheDocument();
    expect(screen.getByLabelText("Show estimates in")).toHaveValue("JPY");
  });

  it("asks only the lookup service, with no credentials, and only once a day", async () => {
    const fetch = visit({ trace: "loc=JP\n" });
    await screen.findByText(/^about /);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe("https://www.cloudflare.com/cdn-cgi/trace");
    expect(fetch.mock.calls[0][1]).toMatchObject({ credentials: "omit" });
    // The next page load finds a fresh answer stored and does not ask again.
    const again = visit({ trace: "loc=JP\n" });
    await screen.findAllByText(/^about /);
    expect(again).not.toHaveBeenCalled();
  });

  it("makes someone in India with a foreign time zone see rupees", async () => {
    visit({ timeZone: "America/New_York", trace: "loc=IN\n" });
    await waitFor(() => expect(screen.getByLabelText("Show estimates in")).toHaveValue("INR"));
    expect(screen.queryByText(/^about /)).not.toBeInTheDocument();
  });

  it("is beaten by a currency the visitor chose themselves", async () => {
    window.localStorage.setItem("canvico_currency", "USD");
    visit({ trace: "loc=JP\n" });
    expect(await screen.findByText("about US$590")).toBeInTheDocument();
  });

  it.each([
    ["unknown", "loc=XX\n"],
    ["anonymised", "loc=T1\n"],
    ["not an answer", "nope"],
  ])("falls back to the time zone when the answer is %s", async (_, trace) => {
    visit({ timeZone: "Asia/Kolkata", trace });
    await act(async () => {});
    expect(screen.queryByText(/^about /)).not.toBeInTheDocument();
    expect(window.localStorage.getItem("canvico_ip_country")).toBeNull();
  });

  it("falls back to the time zone when the lookup fails", async () => {
    visit({ timeZone: "America/New_York", trace: new Error("blocked") });
    expect(await screen.findByText("about US$590")).toBeInTheDocument();
  });

  it("lets someone in India pick a currency for estimates", async () => {
    visit({ trace: "loc=IN\n" });
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText("Show estimates in"), "USD");
    expect(screen.getByText("about US$590")).toBeInTheDocument();
  });
});

describe("guessRegion with a known country", () => {
  it("prefers it to the browser's guess", () => {
    expect(guessRegion({ timeZone: "Asia/Kolkata", languages: ["en-IN"], country: "FI" })).toEqual({ india: false, country: "FI", currency: "EUR" });
    expect(guessRegion({ timeZone: "Europe/London", languages: [], country: "IN" })).toEqual({ india: true, country: "IN", currency: "INR" });
    expect(guessRegion({ timeZone: "Asia/Kolkata", languages: [], country: "BR" }).currency).toBe("USD");
    expect(guessRegion({ timeZone: "Asia/Kolkata", languages: [], country: null }).india).toBe(true);
  });
});
