import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CheckoutFlow from "./CheckoutFlow";
import { BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => {
  const router = { push: vi.fn(), replace: vi.fn() };
  return { router };
});
vi.mock("next/navigation", () => ({ useRouter: () => nav.router, usePathname: () => "/x" }));

const PURCHASE = "POST /api/v1/artworks/w-1/purchase";
const PAY = "POST /api/v1/orders/o-1/pay";
const ARTWORK = {
  id: "w-1", slug: "blue", title: "Blue", listing_type: "sale", price: "16000.00",
  primary_image_url: "https://cdn.example/b.webp", artist: { slug: "e", display_name: "Elena" },
};
const PAID = { order: { id: "o-1", status: "paid" }, state: "paid" };
const DUE = () => new Date(Date.now() + 30 * 60 * 1000).toISOString();
const placed = (over = {}) => ({
  order: { id: "o-1", status: "pending_payment", amount: "16000.00", payment_due_at: DUE(), ...over },
  razorpay: { key_id: "rzp_test_key", order_id: "order_X", amount: 1600000, currency: "INR" },
});

let rzp; // the last Razorpay instance and its options
beforeEach(() => {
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
  vi.useRealTimers();
});

const USER = { ...BUYER_ME, full_name: "Bhaskar B", email: "buyer@example.test" };

async function fillForm(user, over = {}) {
  const v = { name: "Asha Rao", phone: "98765 43210", line1: "12 MG Road", line2: "", city: "Pune", state: "Maharashtra", pincode: "411001", ...over };
  await user.clear(screen.getByLabelText("Full name"));
  if (v.name) await user.type(screen.getByLabelText("Full name"), v.name);
  await user.type(screen.getByLabelText("Mobile number"), v.phone);
  await user.type(screen.getByLabelText("Address line 1"), v.line1);
  if (v.line2) await user.type(screen.getByLabelText("Address line 2 (optional)"), v.line2);
  await user.type(screen.getByLabelText("City"), v.city);
  if (v.state) await user.selectOptions(screen.getByLabelText("State"), v.state);
  await user.type(screen.getByLabelText("PIN code"), v.pincode);
}
const agree = (user) => user.click(screen.getByRole("checkbox"));
const pay = (user) => user.click(screen.getByRole("button", { name: /^Pay/ }));

function start(routes, artwork = ARTWORK) {
  loggedIn();
  const api = mockApi(routes);
  render(<CheckoutFlow artwork={artwork} user={USER} pollMs={5} />);
  return api;
}

describe("checkout page", () => {
  it("shows the order summary with the price as the total and no shipping line", () => {
    start({});
    const summary = screen.getByRole("complementary", { name: "Order summary" });
    expect(summary).toHaveTextContent("Blue");
    expect(summary).toHaveTextContent("by Elena");
    expect(summary).toHaveTextContent("Total₹ 16,000");
    expect(summary).toHaveTextContent("Shipping within India included.");
    expect(summary).not.toHaveTextContent(/shipping (charge|cost|fee)/i);
    expect(screen.getByRole("button", { name: "Pay ₹ 16,000" })).toBeInTheDocument();
  });

  it("labels every field and sets autocomplete attributes", () => {
    start({});
    const expected = {
      "Full name": "name", "Mobile number": "tel", "Address line 1": "address-line1",
      "Address line 2 (optional)": "address-line2", City: "address-level2", State: "address-level1", "PIN code": "postal-code",
    };
    for (const [label, ac] of Object.entries(expected)) expect(screen.getByLabelText(label)).toHaveAttribute("autocomplete", ac);
    expect(screen.getByLabelText("State").options.length).toBeGreaterThan(30);
    expect(screen.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "Cancellation and refund policy" })).toHaveAttribute("href", "/refunds");
    expect(screen.getByRole("link", { name: "Shipping and delivery policy" })).toHaveAttribute("href", "/shipping");
  });

  it("validates before calling the API: required fields, phone, PIN code and the policies box", async () => {
    const api = start({});
    const user = userEvent.setup();
    await pay(user);
    for (const text of [
      "Enter a 10-digit mobile number.", "Enter the first line of the address.", "Enter the city.",
      "Choose the state.", "Enter a 6-digit PIN code.", "Please agree to continue.",
    ]) expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByLabelText("Mobile number")).toHaveFocus();
    expect(screen.getByLabelText("Mobile number")).toHaveAttribute("aria-invalid", "true");
    expect(api.all()).toHaveLength(0);

    await fillForm(user, { pincode: "01234" });
    await agree(user);
    await pay(user);
    expect(screen.getByText("Enter a 6-digit PIN code.")).toBeInTheDocument();
    expect(api.calls(PURCHASE)).toHaveLength(0);
  });

  it("creates the order, opens Razorpay with the server's values and prefill, and confirms the payment", async () => {
    const api = start({ [PURCHASE]: { body: placed() }, [PAY]: { body: PAID } });
    const user = userEvent.setup();
    await fillForm(user, { line2: "Koregaon Park" });
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());

    expect(api.calls(PURCHASE)[0].body).toEqual({
      shipping_name: "Asha Rao",
      shipping_phone: "9876543210",
      shipping_address: { line1: "12 MG Road", line2: "Koregaon Park", city: "Pune", state: "Maharashtra", pincode: "411001", country: "IN" },
    });
    expect(rzp.options).toMatchObject({
      key: "rzp_test_key", order_id: "order_X", amount: 1600000, currency: "INR", name: "Canvico",
      prefill: { name: "Asha Rao", email: "buyer@example.test", contact: "9876543210" },
      theme: { color: "#6b0f2a" },
    });

    const response = { razorpay_payment_id: "pay_1", razorpay_order_id: "order_X", razorpay_signature: "sig" };
    await act(async () => rzp.options.handler(response));
    await waitFor(() => expect(nav.router.push).toHaveBeenCalledWith("/orders/o-1?placed=1"));
    expect(api.calls(PAY)[0].body).toEqual(response);
  });

  it("omits address line 2 when it is empty", async () => {
    const api = start({ [PURCHASE]: { body: placed() } });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    expect(api.calls(PURCHASE)[0].body.shipping_address).not.toHaveProperty("line2");
  });

  it.each([
    [409, "This artwork is no longer available"],
    [503, "Payments are temporarily unavailable. Please try again in a moment."],
    [403, "You can't buy your own artwork"],
    [502, "The payment could not be started. Please try again."],
    [503, "Payments are not available yet"],
  ])("shows the backend's %s text verbatim and opens no payment window", async (status, detail) => {
    start({ [PURCHASE]: { status, body: { detail } } });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(detail);
    expect(rzp.open).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeEnabled();
  });

  it("keeps the user on the page after dismissal, with Resume payment and the time left", async () => {
    start({ [PURCHASE]: { body: placed() } });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    act(() => rzp.options.modal.ondismiss());

    expect(screen.getByText(/Time left to pay: 30:00|Time left to pay: 29:5\d/)).toBeInTheDocument();
    rzp.open.mockClear();
    await user.click(screen.getByRole("button", { name: "Resume payment" }));
    await waitFor(() => expect(rzp.open).toHaveBeenCalledTimes(1));
    expect(nav.router.push).not.toHaveBeenCalled();
  });

  it("stops offering Resume once the hold has ended", async () => {
    start({ [PURCHASE]: { body: placed({ payment_due_at: new Date(Date.now() + 1500).toISOString() }) } });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    act(() => rzp.options.modal.ondismiss());
    expect(await screen.findByText(/The hold has ended/, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resume payment" })).not.toBeInTheDocument();
  });

  it("explains a failed payment in plain words and lets the buyer retry", async () => {
    start({ [PURCHASE]: { body: placed() } });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.on).toHaveBeenCalledWith("payment.failed", expect.any(Function)));
    act(() => rzp.on.mock.calls.find(([name]) => name === "payment.failed")[1]({ error: { description: "x" } }));
    expect(screen.getByRole("alert")).toHaveTextContent("The payment didn’t go through");
    act(() => rzp.options.modal.ondismiss());
    expect(screen.getByRole("button", { name: "Resume payment" })).toBeInTheDocument();
  });

  it("if Razorpay succeeds but confirming fails, says not to pay again and retries with the same receipt", async () => {
    const api = start({
      [PURCHASE]: { body: placed() },
      [PAY]: [{ status: 503, body: { detail: "Try again shortly" } }, { body: PAID }],
      "POST /api/v1/auth/refresh": { status: 401, body: {} },
    });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    const response = { razorpay_payment_id: "pay_1", razorpay_order_id: "order_X", razorpay_signature: "sig" };
    await act(async () => rzp.options.handler(response));
    expect(await screen.findByText(/Please don’t pay again/)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Try again shortly");
    expect(screen.queryByRole("button", { name: /^Pay/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(nav.router.push).toHaveBeenCalledWith("/orders/o-1?placed=1"));
    expect(api.calls(PAY)).toHaveLength(2);
    expect(api.calls(PAY)[1].body).toEqual(response);
    expect(api.calls(PURCHASE)).toHaveLength(1);
  });

  it("never writes payment details to the console", async () => {
    const spies = ["log", "info", "warn", "error", "debug"].map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    start({ [PURCHASE]: { body: placed() }, [PAY]: { body: PAID } });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    await act(async () => rzp.options.handler({ razorpay_payment_id: "pay_SECRET", razorpay_order_id: "order_X", razorpay_signature: "sig_SECRET" }));
    await waitFor(() => expect(nav.router.push).toHaveBeenCalled());
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls));
    expect(logged).not.toMatch(/pay_SECRET|sig_SECRET/);
    spies.forEach((s) => s.mockRestore());
  });

  it("passes razorpay.amount (integer paise) to Checkout untouched", async () => {
    start({ [PURCHASE]: { body: placed() }, [PAY]: { body: PAID } });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    expect(rzp.options.amount).toBe(1600000);
    expect(Number.isInteger(rzp.options.amount)).toBe(true);
  });

  it("on 202 (authorized, not captured) says the payment is being confirmed and polls the order", async () => {
    const api = start({
      [PURCHASE]: { body: placed() },
      [PAY]: { status: 202, body: { order: { id: "o-1", status: "pending_payment" }, state: "pending" } },
      "GET /api/v1/me/orders/o-1": [{ body: { id: "o-1", status: "pending_payment" } }, { body: { id: "o-1", status: "paid" } }],
    });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    await act(async () => rzp.options.handler({ razorpay_payment_id: "p", razorpay_order_id: "order_X", razorpay_signature: "s" }));
    expect(await screen.findByText(/Payment is being confirmed/)).toBeInTheDocument();
    await waitFor(() => expect(nav.router.push).toHaveBeenCalledWith("/orders/o-1?placed=1"));
    expect(api.calls("GET /api/v1/me/orders/o-1")).toHaveLength(2);
    expect(api.calls(PAY)).toHaveLength(1);
  });

  it("still lands on the order page if the capture is slow, which says it is confirming", async () => {
    const api = start({
      [PURCHASE]: { body: placed() },
      [PAY]: { status: 202, body: { order: { id: "o-1", status: "pending_payment" }, state: "pending" } },
      "GET /api/v1/me/orders/o-1": { body: { id: "o-1", status: "pending_payment" } },
    });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    await act(async () => rzp.options.handler({ razorpay_payment_id: "p", razorpay_order_id: "order_X", razorpay_signature: "s" }));
    await waitFor(() => expect(nav.router.push).toHaveBeenCalledWith("/orders/o-1?placed=1"), { timeout: 2000 });
    expect(api.calls("GET /api/v1/me/orders/o-1")).toHaveLength(5);
  });

  it.each([
    [400, "Payment verification failed"],
    [409, "Your payment was received, but this order had expired and the artwork is no longer available. We will refund you."],
  ])("a %s from /pay is shown verbatim, with no pointless retry and a way to contact us", async (status, detail) => {
    start({ [PURCHASE]: { body: placed() }, [PAY]: { status, body: { detail } } });
    const user = userEvent.setup();
    await fillForm(user);
    await agree(user);
    await pay(user);
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
    await act(async () => rzp.options.handler({ razorpay_payment_id: "p", razorpay_order_id: "order_X", razorpay_signature: "s" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(detail);
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
  });

  it("tells a buyer with an open order that it is theirs to complete", () => {
    start({}, { ...ARTWORK, status: "reserved", reserved_by_me: true, pending_order_id: "o-1" });
    expect(screen.getByText(/unfinished order for this artwork/)).toBeInTheDocument();
  });
});

it("says the certificate of authenticity is included", () => {
  start({});
  expect(screen.getByText("Certificate of authenticity included")).toBeInTheDocument();
});
