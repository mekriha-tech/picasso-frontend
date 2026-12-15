import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import QuotePage from "./page";
import { BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ slug: "blue" }),
  usePathname: () => "/artworks/blue/quote",
  useRouter: () => nav.router,
}));

const ART = "GET /api/v1/artworks/blue";
const POST = "POST /api/v1/me/shipping-quotes";
const WORK = { id: "w-1", slug: "blue", title: "Blue", listing_type: "sale", status: "published", price: "16000.00", artist: { slug: "e", display_name: "Elena" } };
const routes = (extra = {}) => ({ "GET /api/v1/auth/me": { body: { ...BUYER_ME, full_name: "Jane Doe" } }, [ART]: { body: WORK }, ...extra });

afterEach(() => {
  resetSession();
  nav.router.push.mockClear();
  nav.router.replace.mockClear();
});

async function fill(user, over = {}) {
  await user.type(screen.getByLabelText("Phone number"), over.phone ?? "+44 7700 900123");
  await user.selectOptions(screen.getByLabelText("Country"), "United Kingdom");
  await user.type(screen.getByLabelText("Address line 1"), "221B Baker Street");
  await user.type(screen.getByLabelText("City"), "London");
}

describe("/artworks/[slug]/quote", () => {
  it("sends logged-out visitors to log in and back", async () => {
    mockApi({});
    render(<QuotePage />);
    await waitFor(() => expect(nav.router.replace).toHaveBeenCalledWith("/login?next=%2Fartworks%2Fblue%2Fquote"));
  });

  it("asks for an overseas address, never India, and sends the request", async () => {
    loggedIn();
    const api = mockApi(routes({ [POST]: { status: 201, body: { id: "q-1", status: "requested" } } }));
    const user = userEvent.setup();
    render(<QuotePage />);
    expect(await screen.findByRole("heading", { name: "Request a shipping quote" })).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toHaveValue("Jane Doe");
    expect(screen.queryByRole("option", { name: "India" })).not.toBeInTheDocument();
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Request a shipping quote" }));
    await waitFor(() => expect(nav.router.push).toHaveBeenCalledWith("/quotes?requested=1"));
    expect(api.calls(POST)[0].body).toEqual({
      artwork_id: "w-1",
      shipping_name: "Jane Doe",
      shipping_phone: "+44 7700 900123",
      address: { line1: "221B Baker Street", city: "London", country: "GB" },
    });
  });

  it("wants the phone number with its country code before asking the server", async () => {
    loggedIn();
    const api = mockApi(routes());
    const user = userEvent.setup();
    render(<QuotePage />);
    await screen.findByRole("heading", { name: "Request a shipping quote" });
    await fill(user, { phone: "07700 900123" });
    await user.click(screen.getByRole("button", { name: "Request a shipping quote" }));
    expect(await screen.findByText(/with its country code, for example/, { selector: "p[id$='-e']" })).toBeInTheDocument();
    expect(api.calls(POST)).toHaveLength(0);
  });

  it("shows the backend's words, with a way to the quotes already open", async () => {
    loggedIn();
    mockApi(routes({ [POST]: { status: 409, body: { detail: "You already have an open quote request for this artwork" } } }));
    const user = userEvent.setup();
    render(<QuotePage />);
    await screen.findByRole("heading", { name: "Request a shipping quote" });
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Request a shipping quote" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You already have an open quote request for this artwork");
    expect(screen.getByRole("link", { name: "My shipping quotes" })).toHaveAttribute("href", "/quotes");
  });

  it.each([
    ["sold", { status: "sold", sold: true }],
    ["not for sale", { listing_type: "display", price: null }],
  ])("a %s artwork gets a message, not a form", async (_, over) => {
    loggedIn();
    mockApi(routes({ [ART]: { body: { ...WORK, ...over } } }));
    render(<QuotePage />);
    expect(await screen.findByRole("heading", { name: "This artwork can’t be bought right now" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Phone number")).not.toBeInTheDocument();
  });
});
