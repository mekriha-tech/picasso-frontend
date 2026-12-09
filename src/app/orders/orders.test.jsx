import { render, screen, waitFor } from "@testing-library/react";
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
  id: "o-1", status: "paid", amount: "16000.00", created_at: "2026-12-09T10:00:00Z", artwork: ART,
  shipping_name: "Asha Rao", shipping_address: { line1: "12 MG Road", city: "Pune", state: "Maharashtra", pincode: "411001", country: "IN" },
};

beforeEach(() => window.history.replaceState({}, "", "/orders"));
afterEach(() => {
  resetSession();
  nav.router.replace.mockClear();
});

describe("status labels", () => {
  it.each([
    ["pending", "Awaiting payment"], ["awaiting_payment", "Awaiting payment"], ["paid", "Paid"],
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
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders": { body: { items: [ORDER, { ...ORDER, id: "o-2", status: "pending" }] } } });
    render(<OrdersPage />);
    const links = await screen.findAllByRole("link", { name: /Blue/ });
    expect(links[0]).toHaveAttribute("href", "/orders/o-1");
    expect(links[0]).toHaveTextContent("₹ 16,000");
    expect(links[0]).toHaveTextContent("9 Dec 2026");
    expect(links[0]).toHaveTextContent("Paid");
    expect(links[1]).toHaveTextContent("Awaiting payment");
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
    expect(screen.getByText(/12 MG Road, Pune, Maharashtra, 411001/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Blue" })).toHaveAttribute("href", "/artworks/blue");
    expect(screen.getByText("Shipping within India included.")).toBeInTheDocument();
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
    mockApi({ [ME]: { body: BUYER_ME }, "GET /api/v1/me/orders/o-1": { body: { ...ORDER, status: "pending" } } });
    render(<OrderPage />);
    expect(await screen.findByRole("heading", { name: "We’re confirming your payment" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue to payment" })).toHaveAttribute("href", "/artworks/blue/checkout");
  });
});

describe("studio orders", () => {
  it("lists work, amount, status and date, and shows no buyer address", async () => {
    loggedIn();
    mockApi({ [ME]: { body: ARTIST_ME }, "GET /api/v1/studio/orders": { body: { items: [{ ...ORDER, shipping_name: undefined, shipping_address: undefined }] } } });
    render(<StudioOrdersPage />);
    expect(await screen.findByText("Blue")).toBeInTheDocument();
    expect(screen.getByText(/₹ 16,000 · 9 Dec 2026/)).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/MG Road|Asha/);
  });

  it("is a tab in the studio nav", async () => {
    const { STUDIO_NAV } = await import("@/lib/studio-nav");
    expect(STUDIO_NAV.find((n) => n.label === "Orders")).toMatchObject({ href: "/studio/orders", ready: true });
  });
});
