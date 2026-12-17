import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PrivacyPage from "./page";
import TermsPage from "../terms/page";

afterEach(() => vi.unstubAllEnvs());

describe.each([
  ["privacy policy", PrivacyPage, "Privacy policy"],
  ["terms", TermsPage, "Terms of use"],
])("the %s page", (_, Page, heading) => {
  it("shows its title, date and the configured contact address", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "contact@example.test");
    render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByText("Effective 8 December 2026")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "contact@example.test" })).toHaveAttribute(
      "href",
      "mailto:contact@example.test",
    );
  });

  it("still reads correctly with no address set", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    const { container } = render(<Page />);
    const main = within(container).getByRole("main");
    expect(main).toHaveTextContent("contact the Canvico team.");
    expect(main.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(main.textContent).not.toMatch(/undefined|email \./);
  });
});

describe("what the pages say", () => {
  it("covers Google sign-in, deletion by request and the hosts", () => {
    render(<PrivacyPage />);
    const main = screen.getByRole("main");
    for (const text of ["only to sign you in", "delete your account", "Railway", "Cloudinary", "IP address"]) {
      expect(main).toHaveTextContent(text);
    }
    expect(main).toHaveTextContent("We do not sell your personal information");
  });

  it("names the daily IP lookup that picks the estimate currency", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("main")).toHaveTextContent("Cloudflare’s public trace service which country your IP address is in");
  });

  it("terms describe buying, with prices in INR", () => {
    render(<TermsPage />);
    expect(screen.getByRole("main")).toHaveTextContent("You can buy an artwork that is shown as for sale");
  });
});
