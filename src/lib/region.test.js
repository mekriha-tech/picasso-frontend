import { afterEach, describe, expect, it, vi } from "vitest";
import { getRates } from "./rates-server";
import { guessRegion } from "./region";

describe("guessing where a visitor is", () => {
  it.each([
    ["Asia/Kolkata", ["en-US"], "IN", "INR"],
    ["Asia/Calcutta", [], "IN", "INR"],
    ["UTC", [], "IN", "INR"],
    ["Europe/London", ["en-IN"], "GB", "GBP"],
    ["Asia/Dubai", ["en-US"], "AE", "AED"],
    ["America/Chicago", ["en"], "US", "USD"],
    ["Europe/Warsaw", ["pl-PL"], "PL", "EUR"],
    ["Africa/Nairobi", ["en"], null, "USD"],
  ])("%s with %j", (timeZone, languages, country, currency) => {
    expect(guessRegion({ timeZone, languages })).toEqual({ india: country === "IN", country, currency });
  });
});

describe("exchange rates", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps only the currencies we offer, cached for a day", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ result: "success", base_code: "INR", rates: { USD: 0.011, XYZ: 2 } }) });
    vi.stubGlobal("fetch", fetch);
    expect(await getRates()).toEqual({ USD: 0.011 });
    expect(fetch.mock.calls[0][1].next).toEqual({ revalidate: 86400 });
  });

  it.each([
    ["the service is unreachable", () => Promise.reject(new Error("offline"))],
    ["it refuses", async () => ({ ok: false, status: 429 })],
    ["it answers something else", async () => ({ ok: true, json: async () => ({ result: "error" }) })],
  ])("gives none when %s", async (_, answer) => {
    vi.stubGlobal("fetch", vi.fn(answer));
    expect(await getRates()).toBeNull();
  });
});
