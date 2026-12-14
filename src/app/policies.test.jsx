import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContactPage from "./contact/page";
import RefundsPage from "./refunds/page";
import ShippingPage from "./shipping/page";
import TermsPage from "./terms/page";

afterEach(() => vi.unstubAllEnvs());

describe.each([
  ["refunds", RefundsPage, "Cancellation and refund policy"],
  ["shipping", ShippingPage, "Shipping and delivery policy"],
  ["contact", ContactPage, "Contact"],
])("/%s", (_, Page, title) => {
  it("renders its heading, with no email baked into the page", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    const { container } = render(<Page />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(screen.getAllByText(/contact the Canvico team/).length).toBeGreaterThan(0);
  });

  it("uses NEXT_PUBLIC_CONTACT_EMAIL when set", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "contact@example.test");
    render(<Page />);
    expect(screen.getAllByRole("link", { name: "contact@example.test" })[0]).toHaveAttribute(
      "href",
      "mailto:contact@example.test",
    );
  });
});

describe("policy wording", () => {
  it("refunds: no returns for a change of mind, damage or mismatch reported with photos, refund to the original method", () => {
    render(<RefundsPage />);
    expect(screen.getByText(/because you have changed your mind/)).toBeInTheDocument();
    expect(screen.getByText(/damaged in transit, or is not as it was described/)).toBeInTheDocument();
    expect(screen.getByText(/clear photos of the artwork/)).toBeInTheDocument();
    expect(screen.getByText(/payment method you used/)).toBeInTheDocument();
  });

  it("says each painting bought comes with a signed certificate of authenticity", () => {
    render(<ShippingPage />);
    expect(screen.getByText(/certificate of authenticity signed by the artist is included with each painting bought/)).toBeInTheDocument();
  });

  it("shipping is included in the price, with no separate charge", () => {
    for (const Page of [ShippingPage, TermsPage]) {
      const { container, unmount } = render(<Page />);
      expect(container.textContent).toMatch(/Shipping within India is included/);
      expect(container.textContent).toMatch(/no separate shipping charge/);
      unmount();
    }
    render(<RefundsPage />);
    expect(screen.getByText(/with shipping within India included/)).toBeInTheDocument();
  });

  it("states no specific numbers of days or hours", () => {
    for (const Page of [RefundsPage, ShippingPage]) {
      const { container, unmount } = render(<Page />);
      expect(container.textContent).not.toMatch(/\b\d+\s*(business |working )?(days?|hours?|weeks?)\b/i);
      unmount();
    }
  });

  it("terms: Buying no longer says purchases are unavailable and links both policies", () => {
    render(<TermsPage />);
    expect(screen.queryByText(/not available through the site yet/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Shipping and delivery policy" })).toHaveAttribute("href", "/shipping");
    expect(screen.getByRole("link", { name: "Cancellation and refund policy" })).toHaveAttribute("href", "/refunds");
  });
});
