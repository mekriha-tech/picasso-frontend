import { describe, expect, it } from "vitest";
import config from "../next.config.js";

describe("www redirect", () => {
  it("is one permanent redirect from the www host to the bare domain, path kept", async () => {
    const [rule, ...rest] = await config.redirects();
    expect(rest).toEqual([]);
    expect(rule).toMatchObject({ source: "/:path*", destination: "https://canvico.com/:path*", permanent: true });

    // Next matches the whole Host header (without port) against this.
    const host = new RegExp(`^${rule.has[0].value}$`);
    expect(host.test("www.canvico.com")).toBe(true);
    for (const other of ["canvico.com", "picasso.up.railway.app", "localhost", "wwwxcanvico.com"]) {
      expect(host.test(other)).toBe(false);
    }
  });

  it("leaves the API proxy as it was", async () => {
    const [proxy] = await config.rewrites();
    expect(proxy.source).toBe("/api/:path*");
    expect(proxy.destination).toMatch(/\/api\/:path\*$/);
  });
});
