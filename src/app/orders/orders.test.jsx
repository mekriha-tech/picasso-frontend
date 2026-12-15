import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrderPage from "./[id]/page";
import OrdersPage from "./page";
import StudioOrdersPage from "@/app/studio/orders/page";
import { orderStatusLabel } from "@/lib/orders";
import { ARTIST_ME, BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => {
  const router = { push: vi.fn(), replace: vi.fn() };
  return { router };
});
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "o-1" }),
  usePathname: () => "/orders",
  useRouter: () => nav.router,
}));

const ME = "GET /api/v1/auth/me";
const ART = { id: "w-1", slug: "blue", title: "Blue", artist: { display_name: "Elena" } };
const ORDER = {
  id: "o-1", order_number: "CNV-2026-7K3QX9HM", status: "paid", amount: "16000.00", created_at: "2026-12-09T10:00:00Z", artwork: ART,
  shipping_name: "Asha Rao", shipping_address: { line1: "12 MG Road", city: "Pune", state: "Maharashtra", pincode: "411001", country: "IN" },
};

beforeEach(() => window.history.replaceState({}, "", "/orders"));
afterEach(() => {
  resetSession();
  nav.router.replace.mockClear();
});

describe("status labels", () => {
  it.each([
    ["pending_payment", "Awaiting payment"], ["paid", "Paid"],
    ["fulfilled", "Fulfilled"], ["cancelled", "Cancelled"], ["refunded", "Refunded"], ["on_hold", "On hold"],
  ])("%s reads as %s", (status, label) => expect(orderStatusLabel(status)).toBe(label));
});

describe("/orders", () => {
  it("sends logged-out visitors to login", async () => {
    mockApi({});
    render(<OrdersPage />);
    await waitFor(() => expect(nav.router.replace).toHaveBeenCalledWith("/login?next=%2Forders"));
  });

  it("lists the buyer's orders with work, amount, plain status and date", async () => {
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders": { body: { items: [ORDER, { ...ORDER, id: "o-2", status: "pending_payment" }] } } });
    render(<OrdersPage />);
    const links = await screen.findAllByRole("link", { name: /Blue/ });
    expect(links[0]).toHaveAttribute("href", "/orders/o-1");
    expect(links[0]).toHaveTextContent("₹ 16,000");
    expect(links[0]).toHaveTextContent("9 Dec 2026");
    expect(links[0]).toHaveTextContent("Paid");
    expect(links[1]).toHaveTextContent("Awaiting payment");
    expect(links[0]).toHaveTextContent("CNV-2026-7K3QX9HM");
  });

  it("loads more when the API gives a next_cursor", async () => {
    loggedIn();
    const api = mockApi({
      [ME]: { body: BUYER_ME },
      "GET /api/v1/me/orders": (req) =>
        req.url.includes("cursor=c1")
          ? { body: { items: [{ ...ORDER, id: "o-9", artwork: { ...ART, title: "Green" } }], next_cursor: null } }
          : { body: { items: [ORDER], next_cursor: "c1" } },
    });
    const user = userEvent.setup();
    render(<OrdersPage />);
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("link", { name: /Green/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    expect(api.all().some((c) => c.url.includes("cursor=c1"))).toBe(true);
  });

  it("says so when there are no orders", async () => {
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders": { body: [] } });
    render(<OrdersPage />);
    expect(await screen.findByText(/haven’t bought anything yet/)).toBeInTheDocument();
  });

  it("shows the backend's error", async () => {
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders": { status: 500, body: { detail: "Orders are unavailable" } } });
    render(<OrdersPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Orders are unavailable");
  });
});

describe("/orders/[id]", () => {
  it("shows one order with its delivery address", async () => {
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders/o-1": { body: ORDER } });
    render(<OrderPage />);
    expect(await screen.findByRole("heading", { name: "Order" })).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("CNV-2026-7K3QX9HM")).toBeInTheDocument();
    expect(screen.getByText(/12 MG Road, Pune, Maharashtra, 411001/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Blue" })).toHaveAttribute("href", "/artworks/blue");
    expect(screen.getByText("Shipping within India included.")).toBeInTheDocument();
    expect(screen.getByText("Certificate of authenticity included")).toBeInTheDocument();
  });

  it("shows an overseas order's artwork, shipping and address, with no India-only line", async () => {
    loggedIn();
    const order = { ...ORDER, amount: "20500.60", artwork_amount: "16000.10", shipping_amount: "4500.50", shipping_country: "GB", quote_id: "q-1", shipping_address: null, overseas_address: { line1: "221B Baker Street", line2: null, city: "London", state: null, postal_code: "NW1 6XE", country: "GB" } };
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders/o-1": { body: order } });
    render(<OrderPage />);
    expect(await screen.findByText("₹ 4,500.50")).toBeInTheDocument();
    expect(screen.getByText("₹ 16,000.10")).toBeInTheDocument();
    expect(screen.getByText("₹ 20,500.60")).toBeInTheDocument();
    expect(screen.getByText(/221B Baker Street, London, NW1 6XE, United Kingdom/)).toBeInTheDocument();
    expect(screen.queryByText("Shipping within India included.")).not.toBeInTheDocument();
    expect(screen.getByText("Import duties and local taxes are not included.")).toBeInTheDocument();
  });

  it.each(["cancelled", "refunded"])("promises no certificate on a %s order", async (status) => {
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders/o-1": { body: { ...ORDER, status } } });
    render(<OrderPage />);
    await screen.findByRole("heading", { name: "Order" });
    expect(screen.queryByText("Certificate of authenticity included")).not.toBeInTheDocument();
  });

  it("is the confirmation page after paying (?placed=1)", async () => {
    window.history.replaceState({}, "", "/orders/o-1?placed=1");
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders/o-1": { body: ORDER } });
    render(<OrderPage />);
    expect(await screen.findByRole("heading", { name: "Thank you for your order" })).toBeInTheDocument();
  });

  it("says it is confirming if the order is not marked paid yet, and offers to continue to payment later", async () => {
    window.history.replaceState({}, "", "/orders/o-1?placed=1");
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders/o-1": { body: { ...ORDER, status: "pending_payment" } } });
    render(<OrderPage />);
    expect(await screen.findByRole("heading", { name: "We’re confirming your payment" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue to payment" })).toHaveAttribute("href", "/artworks/blue/checkout");
  });
});

describe("studio orders", () => {
  it("lists work, amount, status and date, and shows no buyer address", async () => {
    loggedIn();
    mockApi({ [ME]: { body: ARTIST_ME }, "GET /api/v1/studio/orders": { body: { items: [{ order_number: "CNV-2026-7K3QX9HM", status: "paid", amount: "16000.00", currency: "INR", artwork: ART, created_at: ORDER.created_at, paid_at: ORDER.created_at, fulfilled_at: null }], next_cursor: null } } });
    render(<StudioOrdersPage />);
    expect(await screen.findByText("Blue")).toBeInTheDocument();
    expect(screen.getByText(/₹ 16,000 · 9 Dec 2026/)).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("CNV-2026-7K3QX9HM")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/MG Road|Asha/);
  });

  it("is a tab in the studio nav", async () => {
    const { STUDIO_NAV } = await import("@/lib/studio-nav");
    expect(STUDIO_NAV.find((n) => n.label === "Orders")).toMatchObject({ href: "/studio/orders", ready: true });
  });
});
