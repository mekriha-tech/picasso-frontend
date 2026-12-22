import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SiteFooter from "./SiteFooter";
import { HomeFooter } from "./home/Rails";

const nav = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));

const hrefs = () => screen.queryAllByRole("link").map((l) => l.getAttribute("href"));

describe("legal links in footers", () => {
  it.each(["/login", "/signup", "/artists", "/artworks/blue", "/gallery", "/studio", "/privacy"])(
    "are under %s",
    (path) => {
      nav.path = path;
      render(<SiteFooter />);
      expect(hrefs()).toEqual(["/privacy", "/terms", "/refunds", "/shipping", "/copyright", "/faq", "/contact", "/questions"]);
    },
  );

  it.each(["/", "/home"])("are not repeated on %s, which has its own footer", (path) => {
    nav.path = path;
    const { container } = render(<SiteFooter />);
    expect(container).toBeEmptyDOMElement();
  });

  it("are in the home footer", () => {
    render(<HomeFooter />);
    expect(hrefs()).toEqual(expect.arrayContaining(["/privacy", "/terms", "/refunds", "/shipping", "/copyright", "/faq", "/contact", "/questions"]));
  });
});
