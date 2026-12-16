import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import QuotesPage from "./page";
import { BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => nav.router, usePathname: () => "/quotes" }));

const ME = "GET /api/v1/auth/me";
const LIST = "GET /api/v1/me/shipping-quotes";
const ORDER = "POST /api/v1/me/shipping-quotes/q-2/order";
const PAY = "POST /api/v1/orders/o-9/pay";
const ART = { id: "w-1", slug: "blue", title: "Blue", artist_name: "Elena", artist: { display_name: "Elena" }, primary_image_url: null };
const base = { shipping_name: "Jane Doe", shipping_phone: "+447700900123", address: { line1: "221B Baker Street", city: "London", country: "GB" }, artwork: ART, currency: "INR" };
const quote = (id, status, over = {}) => ({ id, status, ...base, artwork_price: null, shipping_amount: null, total: null, note: null, decline_reason: null, expires_at: null, order_id: null, ...over });
const quoted = quote("q-2", "quoted", { artwork_price: "16000.10", shipping_amount: "4500.50", total: "20500.60", note: "Shipped crated.", expires_at: "2026-12-20T10:00:00Z" });
const razorpay = { key_id: "rzp_test_key", order_id: "order_X", amount: 2050060, currency: "INR" };

let rzp;
beforeEach(() => {
  window.history.replaceState(null, "", "/quotes");
  rzp = { open: vi.fn(), on: vi.fn(), options: null };
  window.Razorpay = function (options) {
    rzp.options = options;
    return rzp;
  };
});
afterEach(() => {
  resetSession();
  delete window.Razorpay;
  nav.router.push.mockClear();
  nav.router.replace.mockClear();
});

const open = (items, extra = {}) => {
  loggedIn();
  return mockApi({ [ME]: { body: BUYER_ME }, [LIST]: { body: { items, next_cursor: null } }, ...extra });
};

describe("/quotes", () => {
  it("sends logged-out visitors to log in and back", async () => {
    mockApi({});
    render(<QuotesPage />);
    await waitFor(() => expect(nav.router.replace).toHaveBeenCalledWith("/login?next=%2Fquotes"));
  });

  it("explains each state of a request", async () => {
    open([
      quote("q-1", "requested"),
      quote("q-3", "declined", { decline_reason: "We cannot ship there." }),
      quote("q-4", "expired"),
      quote("q-5", "closed"),
      quote("q-6", "paid", { order_id: "o-6" }),
    ]);
    render(<QuotesPage />);
    expect(await screen.findByText(/working out the shipping/)).toBeInTheDocument();
    expect(screen.getByText("We cannot ship there.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new one" })).toHaveAttribute("href", "/artworks/blue/quote");
    expect(screen.getByText(/no longer available/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View your order" })).toHaveAttribute("href", "/orders/o-6");
    expect(screen.getAllByText("Deliver to Jane Doe, 221B Baker Street, London, United Kingdom", { exact: false })).toHaveLength(5);
  });

  it("welcomes a new request", async () => {
    window.history.replaceState(null, "", "/quotes?requested=1");
    open([quote("q-1", "requested")]);
    render(<QuotesPage />);
    expect(await screen.findByText(/Your request has been sent/)).toBeInTheDocument();
  });

  it("shows a ready quote's price, shipping and total, and needs the duties tick before paying", async () => {
    const api = open([quoted]);
    const user = userEvent.setup();
    render(<QuotesPage />);
    const card = (await screen.findByText("Shipped crated.")).closest("li");
    expect(within(card).getByText("₹ 16,000.10")).toBeInTheDocument();
    expect(within(card).getByText("₹ 4,500.50")).toBeInTheDocument();
    expect(within(card).getByText("₹ 20,500.60")).toBeInTheDocument();
    expect(within(card).getByText(/valid until 20 Dec 2026/)).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Pay" }));
    expect(await within(card).findByRole("alert")).toHaveTextContent("Please accept that import duties and local taxes are yours to pay.");
    expect(api.calls(ORDER)).toHaveLength(0);
  });

  it("pays the quoted total, sends no amount, and ends on the order", async () => {
    const api = open([quoted], {
      [ORDER]: { status: 201, body: { order: { id: "o-9", status: "pending_payment" }, razorpay } },
      [PAY]: { body: { order: { id: "o-9", status: "paid" }, state: "paid" } },
    });
    const user = userEvent.setup();
    render(<QuotesPage />);
    await user.click(await screen.findByRole("checkbox", { name: /import duties and local taxes are mine/ }));
    await user.click(screen.getByRole("button", { name: "Pay" }));
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    expect(api.calls(ORDER)[0].body).toEqual({ accept_duties: true });
    expect(rzp.options).toMatchObject({ key: "rzp_test_key", order_id: "order_X", amount: 2050060, currency: "INR" });
    rzp.options.handler({ razorpay_payment_id: "pay_1", razorpay_order_id: "order_X", razorpay_signature: "sig" });
    await waitFor(() => expect(nav.router.push).toHaveBeenCalledWith("/orders/o-9?placed=1"));
    expect(api.calls(PAY)[0].body).toEqual({ razorpay_payment_id: "pay_1", razorpay_order_id: "order_X", razorpay_signature: "sig" });
  });

  it("shows the backend's own words when the quote cannot be paid", async () => {
    open([quoted], { [ORDER]: { status: 409, body: { detail: "This quote has expired. Please request a new one." } } });
    const user = userEvent.setup();
    render(<QuotesPage />);
    await user.click(await screen.findByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Pay" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This quote has expired. Please request a new one.");
    expect(rzp.open).not.toHaveBeenCalled();
  });

  it("offers to resume when the payment window is closed", async () => {
    open([quoted], { [ORDER]: { status: 201, body: { order: { id: "o-9" }, razorpay } } });
    const user = userEvent.setup();
    render(<QuotesPage />);
    await user.click(await screen.findByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Pay" }));
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    rzp.options.modal.ondismiss();
    expect(await screen.findByRole("button", { name: "Resume payment" })).toBeInTheDocument();
  });

  it("cancels a waiting request and offers to request again", async () => {
    const api = open([quote("q-1", "requested"), quote("q-7", "quoted", { order_id: "o-3", total: "1.00", artwork_price: "1.00", shipping_amount: "0.00" })], {
      "POST /api/v1/me/shipping-quotes/q-1/cancel": { body: quote("q-1", "cancelled") },
    });
    const user = userEvent.setup();
    render(<QuotesPage />);
    // Only the quote without an order can be cancelled.
    expect(await screen.findAllByRole("button", { name: "Cancel this request" })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Cancel this request" }));
    expect(await screen.findByText(/You cancelled this request/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request again" })).toHaveAttribute("href", "/artworks/blue/quote");
    expect(api.calls("POST /api/v1/me/shipping-quotes/q-1/cancel")).toHaveLength(1);
  });

  it("shows the backend's words when cancelling is refused", async () => {
    open([quote("q-1", "requested")], {
      "POST /api/v1/me/shipping-quotes/q-1/cancel": { status: 409, body: { detail: "This quote can no longer be cancelled" } },
    });
    const user = userEvent.setup();
    render(<QuotesPage />);
    await user.click(await screen.findByRole("button", { name: "Cancel this request" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This quote can no longer be cancelled");
  });

  it("says so when there are none", async () => {
    open([]);
    render(<QuotesPage />);
    expect(await screen.findByText(/No quotes yet/)).toBeInTheDocument();
  });
});
