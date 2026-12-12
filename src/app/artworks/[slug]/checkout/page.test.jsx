import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CheckoutPage from "./page";
import { ARTIST_ME, BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => {
  const router = { push: vi.fn(), replace: vi.fn() };
  return { router };
});
vi.mock("next/navigation", () => ({
  useParams: () => ({ slug: "blue" }),
  usePathname: () => "/artworks/blue/checkout",
  useRouter: () => nav.router,
}));

const ART = "GET /api/v1/artworks/blue";
const WORK = { id: "w-1", slug: "blue", title: "Blue", listing_type: "sale", status: "published", price: "16000.00", artist: { slug: "e", display_name: "E" } };

afterEach(() => {
  resetSession();
  nav.router.replace.mockClear();
});

describe("/artworks/[slug]/checkout", () => {
  it("sends logged-out visitors to login and back here", async () => {
    mockApi({});
    render(<CheckoutPage />);
    await waitFor(() =>
      expect(nav.router.replace).toHaveBeenCalledWith("/login?next=%2Fartworks%2Fblue%2Fcheckout"),
    );
  });

  it("shows the form for an artwork on sale, and loads Razorpay's script only when asked to pay", async () => {
    loggedIn();
    mockApi({ "GET /api/v1/auth/me": { body: BUYER_ME }, [ART]: { body: WORK } });
    render(<CheckoutPage />);
    expect(await screen.findByRole("heading", { name: "Checkout" })).toBeInTheDocument();
    expect(document.querySelector('script[src*="razorpay"]')).toBeNull();
  });

  it.each([
    ["sold", { status: "sold", sold: true }, "This artwork has been sold"],
    ["reserved", { status: "reserved" }, "This artwork is reserved"],
    ["not for sale", { listing_type: "display", price: null }, "This artwork is not for sale"],
  ])("a %s artwork gets a message, not a form", async (_, over, title) => {
    loggedIn();
    mockApi({ "GET /api/v1/auth/me": { body: BUYER_ME }, [ART]: { body: { ...WORK, ...over } } });
    render(<CheckoutPage />);
    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.queryByLabelText("Full name")).not.toBeInTheDocument();
  });

  it("lets the buyer who holds the reservation continue (reserved_by_me)", async () => {
    loggedIn();
    mockApi({ "GET /api/v1/auth/me": { body: BUYER_ME }, [ART]: { body: { ...WORK, status: "reserved", reserved_by_me: true, pending_order_id: "o-1" } } });
    render(<CheckoutPage />);
    expect(await screen.findByRole("heading", { name: "Checkout" })).toBeInTheDocument();
  });

  it("explains a reserved artwork and points to My orders", async () => {
    loggedIn();
    mockApi({ "GET /api/v1/auth/me": { body: BUYER_ME }, [ART]: { body: { ...WORK, status: "reserved" } } });
    render(<CheckoutPage />);
    expect(await screen.findByText(/please try again later/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My orders" })).toHaveAttribute("href", "/orders");
  });
});

describe("checkout of your own work", () => {
  it("shows Own Artwork and no payment form, even when opened directly", async () => {
    loggedIn();
    mockApi({
      "GET /api/v1/auth/me": { body: ARTIST_ME },
      "GET /api/v1/me/artist-profile": { body: { slug: "e" } },
      "GET /api/v1/me/notifications": { body: { items: [], unread_count: 0 } },
      [ART]: { body: WORK },
    });
    render(<CheckoutPage />);
    expect(await screen.findByRole("heading", { name: "Own Artwork" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
