import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ArtistRequestLink from "@/components/ArtistRequestLink";
import BecomeAnArtistPage from "./page";
import { ARTIST_ME, BUYER_ME, imageFile, loggedIn, mockApi, mockUploads, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => {
  const router = { replace: vi.fn(), push: vi.fn() };
  return { router };
});
vi.mock("next/navigation", () => ({ useRouter: () => nav.router, usePathname: () => "/become-an-artist" }));

const ME = "GET /api/v1/auth/me";
const APP = "/api/v1/me/artist-application";
const GET_APP = `GET ${APP}`;
const SAVE = `POST ${APP}`;
const SUBMIT = `POST ${APP}/submit`;
const COLLECTOR = { ...BUYER_ME, full_name: "Asha Rao", email: "asha@example.test" };
const NONE = { status: 404, body: { detail: "No application yet" } };
const submitted = (over = {}) => ({
  id: "a-1", status: "submitted", full_name: "Asha Rao", phone: "+919876543210", contact_email: "asha@example.test",
  submitted_at: "2026-12-09T10:00:00Z", reviewed_at: null, rejection_reason: null, works: [], ...over,
});

beforeEach(() => window.history.replaceState({}, "", "/become-an-artist"));
afterEach(() => {
  resetSession();
  nav.router.replace.mockClear();
});

async function fill(user, over = {}) {
  const v = { name: "Asha Rao", phone: "98765 43210", email: "asha@example.test", ...over };
  for (const [label, value] of [["Display name", v.name], ["Phone number", v.phone], ["Contact email", v.email]]) {
    const field = screen.getByLabelText(label);
    await user.clear(field);
    if (value) await user.type(field, value);
  }
}

describe("/become-an-artist", () => {
  it("sends logged-out visitors to login", async () => {
    mockApi({});
    render(<BecomeAnArtistPage />);
    await waitFor(() => expect(nav.router.replace).toHaveBeenCalledWith("/login?next=%2Fbecome-an-artist"));
  });

  it("shows the form with name and email prefilled from the account, and labelled fields", async () => {
    loggedIn();
    mockApi({ [ME]: { body: COLLECTOR }, [GET_APP]: NONE });
    render(<BecomeAnArtistPage />);
    expect(await screen.findByLabelText("Display name")).toHaveValue("Asha Rao");
    expect(screen.getByLabelText("Contact email")).toHaveValue("asha@example.test");
    expect(screen.getByLabelText("Phone number")).toHaveValue("");
    expect(screen.getByLabelText("Phone number")).toHaveAttribute("autocomplete", "tel");
    expect(screen.getByLabelText("Contact email")).toHaveAttribute("autocomplete", "email");
  });

  it("validates before calling the API", async () => {
    loggedIn();
    const api = mockApi({ [ME]: { body: COLLECTOR }, [GET_APP]: NONE });
    render(<BecomeAnArtistPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Display name");
    await fill(user, { name: "", phone: "123", email: "nope" });
    await user.click(screen.getByRole("button", { name: "Send request" }));
    expect(screen.getByText("Enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Enter a 10-digit mobile number.")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByLabelText("Display name")).toHaveFocus();
    expect(api.calls(SAVE)).toHaveLength(0);
  });

  it("saves, submits and confirms: we'll review and get back to you", async () => {
    loggedIn();
    const api = mockApi({ [ME]: { body: COLLECTOR }, [GET_APP]: NONE, [SAVE]: { body: { id: "a-1", status: "draft" } }, [SUBMIT]: { body: submitted() } });
    render(<BecomeAnArtistPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Display name");
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByRole("heading", { name: "Thank you, your request is with us" })).toBeInTheDocument();
    expect(screen.getByText(/We’ll review it and get back to you/)).toBeInTheDocument();
    expect(api.calls(SAVE)[0].body).toEqual({ full_name: "Asha Rao", phone: "9876543210", contact_email: "asha@example.test" });
    expect(screen.getByText("Waiting for review")).toBeInTheDocument();
    expect(screen.getByText("+919876543210")).toBeInTheDocument();
    expect(screen.queryByLabelText("Display name")).not.toBeInTheDocument();
  });

  it("shows the protection notice and sends licence_accepted when the box is ticked", async () => {
    loggedIn();
    const api = mockApi({ [ME]: { body: COLLECTOR }, [GET_APP]: NONE, [SAVE]: { body: { id: "a-1", status: "draft" } }, [SUBMIT]: { body: submitted() } });
    render(<BecomeAnArtistPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Display name");
    expect(screen.getByRole("heading", { name: "How we protect your work" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read the FAQ" })).toHaveAttribute("href", "/faq");
    await fill(user);
    await user.click(screen.getByRole("checkbox", { name: /These works are my own/ }));
    await user.click(screen.getByRole("button", { name: "Send request" }));
    await screen.findByRole("heading", { name: "Thank you, your request is with us" });
    expect(api.calls(SUBMIT)[0].body).toEqual({ licence_accepted: true });
  });

  it("does not need the box while enforcement is off, and shows the backend's message beside it on a 422", async () => {
    loggedIn();
    const api = mockApi({
      [ME]: { body: COLLECTOR },
      [GET_APP]: NONE,
      [SAVE]: { body: { id: "a-1", status: "draft" } },
      [SUBMIT]: { status: 422, body: { detail: { licence_accepted: ["Please confirm the licence."] } } },
    });
    render(<BecomeAnArtistPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Display name");
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("Please confirm the licence.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /These works are my own/ })).toHaveAttribute("aria-invalid", "true");
    expect(api.calls(SUBMIT)).toHaveLength(1);
  });

  it("shows the status instead of the form when a request is already submitted", async () => {
    loggedIn();
    mockApi({ [ME]: { body: COLLECTOR }, [GET_APP]: { body: submitted({ status: "under_review" }) } });
    render(<BecomeAnArtistPage />);
    expect(await screen.findByText("Being reviewed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send request" })).not.toBeInTheDocument();
  });

  it.each([
    [422, { detail: [{ loc: ["body", "phone"], msg: "Value error, Enter a valid 10-digit mobile number" }] }, "Enter a valid 10-digit mobile number", "phone"],
    [422, { detail: { phone: ["Tell us your phone number."] } }, "Tell us your phone number.", "phone"],
    [422, { detail: { non_field_errors: ["You can reapply on 2026-10-05."] } }, "You can reapply on 2026-10-05.", null],
    [422, { detail: { non_field_errors: ["You're already an approved artist."] } }, "You're already an approved artist.", null],
    [409, { detail: "This application has already been submitted." }, "This application has already been submitted.", null],
  ])("shows backend error %#: %s verbatim", async (status, body, text) => {
    loggedIn();
    mockApi({ [ME]: { body: COLLECTOR }, [GET_APP]: NONE, [SAVE]: { body: { id: "a-1", status: "draft" } }, [SUBMIT]: { status, body } });
    render(<BecomeAnArtistPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Display name");
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send request" })).toBeEnabled();
  });

  it("shows a save error (422 on the phone from /save) next to the phone field", async () => {
    loggedIn();
    mockApi({ [ME]: { body: COLLECTOR }, [GET_APP]: NONE, [SAVE]: { status: 422, body: { detail: [{ loc: ["body", "phone"], msg: "Value error, Enter a valid 10-digit mobile number" }] } } });
    render(<BecomeAnArtistPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Display name");
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));
    const msg = await screen.findByText("Enter a valid 10-digit mobile number");
    expect(msg.id).toBe("ar-phone-error");
    expect(screen.getByLabelText("Phone number")).toHaveAttribute("aria-invalid", "true");
  });

  it("tells a rejected applicant, with the reason and the date they can ask again", async () => {
    loggedIn();
    mockApi({
      [ME]: { body: { ...COLLECTOR, artist_status: "rejected" } },
      [GET_APP]: { body: submitted({ status: "rejected", reviewed_at: "2026-12-01T00:00:00Z", rejection_reason: "Please add more detail." }) },
    });
    render(<BecomeAnArtistPage />);
    expect(await screen.findByText("Your last request wasn’t approved.")).toBeInTheDocument();
    expect(screen.getByText("Please add more detail.")).toBeInTheDocument();
    expect(screen.getByText(/ask again from 31 December 2026/)).toBeInTheDocument();
    expect(screen.getByLabelText("Display name")).toBeInTheDocument();
  });

  it("with no application to read, a rejected user still sees the form and the backend's reapply date on submit", async () => {
    loggedIn();
    mockApi({
      [ME]: { body: { ...COLLECTOR, artist_status: "rejected" } },
      [GET_APP]: NONE,
      [SAVE]: { body: { id: "a-2", status: "draft" } },
      [SUBMIT]: { status: 422, body: { detail: { non_field_errors: ["You can reapply on 2026-12-31."] } } },
    });
    render(<BecomeAnArtistPage />);
    const user = userEvent.setup();
    expect(await screen.findByText("Your last request wasn’t approved.")).toBeInTheDocument();
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("You can reapply on 2026-12-31.")).toBeInTheDocument();
  });

  it("shows artists and admins that there is nothing to request", async () => {
    loggedIn();
    mockApi({ [ME]: { body: ARTIST_ME } });
    const view = render(<BecomeAnArtistPage />);
    expect(await screen.findByRole("heading", { name: "You’re an artist" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open your studio" })).toHaveAttribute("href", "/studio");
    view.unmount();
    mockApi({ [ME]: { body: { ...BUYER_ME, is_admin: true } } });
    render(<BecomeAnArtistPage />);
    expect(await screen.findByRole("heading", { name: "You’re an admin" })).toBeInTheDocument();
  });

  it("notices an approval: Check status, and coming back to the tab", async () => {
    loggedIn();
    mockApi({
      [ME]: [{ body: COLLECTOR }, { body: { ...COLLECTOR, artist_status: "approved", artist_profile_id: "ap-9" } }],
      [GET_APP]: { body: submitted() },
    });
    render(<BecomeAnArtistPage />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Check status" }));
    expect(await screen.findByRole("heading", { name: "You’re an artist" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open your studio" })).toBeInTheDocument();
  });

  it("refreshes the user when the tab regains focus", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    loggedIn();
    mockApi({
      [ME]: [{ body: COLLECTOR }, { body: { ...COLLECTOR, artist_status: "approved", artist_profile_id: "ap-9" } }],
      [GET_APP]: { body: submitted() },
    });
    render(<BecomeAnArtistPage />);
    await screen.findByText("Waiting for review");
    vi.setSystemTime(Date.now() + 60000);
    await act(async () => {
      fireEvent(window, new Event("focus"));
    });
    vi.useRealTimers();
    expect(await screen.findByRole("heading", { name: "You’re an artist" })).toBeInTheDocument();
  });
});

describe("footer link", () => {
  it("is a small text link for a signed-in collector", async () => {
    loggedIn();
    mockApi({ [ME]: { body: COLLECTOR } });
    render(<ArtistRequestLink />);
    expect(await screen.findByRole("link", { name: "Request for Artist profile" })).toHaveAttribute("href", "/become-an-artist");
  });

  it.each([
    ["an artist", ARTIST_ME],
    ["an admin", { ...BUYER_ME, is_admin: true }],
  ])("is hidden for %s", async (_, me) => {
    loggedIn();
    const api = mockApi({ [ME]: { body: me } });
    const { container } = render(<ArtistRequestLink />);
    await waitFor(() => expect(api.calls(ME).length).toBeGreaterThan(0));
    expect(container).toBeEmptyDOMElement();
  });

  it("is hidden for visitors, with no request", () => {
    const api = mockApi({});
    const { container } = render(<ArtistRequestLink />);
    expect(container).toBeEmptyDOMElement();
    expect(api.all()).toHaveLength(0);
  });
});

describe("account menu after approval", () => {
  it("shows Studio after the tab regains focus, with no re-login", async () => {
    const { default: SiteHeader } = await import("@/components/home/SiteHeader");
    vi.useFakeTimers({ toFake: ["Date"] });
    loggedIn();
    mockApi({
      [ME]: [{ body: COLLECTOR }, { body: { ...COLLECTOR, artist_status: "approved", artist_profile_id: "ap-9" } }],
      "GET /api/v1/me/artist-profile": { body: { slug: "asha" } },
    });
    render(<SiteHeader />);
    const user = userEvent.setup({ advanceTimers: () => {} });
    await screen.findByRole("button", { name: "Account menu" });
    expect(screen.queryByRole("link", { name: "Studio" })).not.toBeInTheDocument();
    vi.setSystemTime(Date.now() + 60000);
    await act(async () => {
      fireEvent(window, new Event("focus"));
    });
    vi.useRealTimers();
    expect(await screen.findByRole("link", { name: "Studio" })).toHaveAttribute("href", "/studio");
    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(await screen.findByRole("link", { name: "Artist Studio" })).toBeInTheDocument();
  });
});

describe("work photos (optional, up to two)", () => {
  const SLOT = (n) => `${APP}/works/${n}`;
  const saved = (n, over = {}) => ({ slot_index: n, title: "", year: null, medium: null, dimensions: null, image_url: `https://cdn.example/${n}.webp`, preview_url: `https://cdn.example/${n}-p.webp`, ...over });
  const routes = (extra = {}) => ({
    [ME]: { body: COLLECTOR },
    [GET_APP]: NONE,
    [SAVE]: { body: { id: "a-1", status: "draft" } },
    [`PUT ${SLOT(0)}`]: { body: saved(0) },
    [`PUT ${SLOT(1)}`]: { body: saved(1) },
    [SUBMIT]: { body: submitted() },
    ...extra,
  });
  beforeEach(() => {
    let n = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++n}`);
    URL.revokeObjectURL = vi.fn();
    loggedIn();
  });
  afterEach(() => vi.unstubAllGlobals());

  const pick = (user, n, file) => user.upload(document.getElementById(`ar-work-${n - 1}`), file);
  const send = (user) => user.click(screen.getByRole("button", { name: "Send request" }));

  async function open(extra) {
    const api = mockApi(routes(extra));
    render(<BecomeAnArtistPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Display name");
    await user.type(screen.getByLabelText("Phone number"), "9876543210");
    return { api, user };
  }

  it("sends with no works at all", async () => {
    const xhr = mockUploads(() => ({ body: saved(0) }));
    const { api, user } = await open();
    await send(user);
    expect(await screen.findByText("Waiting for review")).toBeInTheDocument();
    expect(xhr.requests).toHaveLength(0);
    expect(api.calls(`PUT ${SLOT(0)}`)).toHaveLength(0);
  });

  it("previews a picked photo, requires a title, then saves, uploads, titles and submits", async () => {
    const xhr = mockUploads(() => ({ status: 200, body: saved(0), progress: [0.5] }));
    const { api, user } = await open();
    await pick(user, 1, imageFile("a.jpg"));
    expect(screen.getByRole("img", { name: "Preview of work 1" })).toHaveAttribute("src", "blob:1");

    await send(user);
    expect(screen.getByText("Give this work a title.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title of work 1")).toHaveFocus();
    expect(api.calls(SAVE)).toHaveLength(0);

    await user.type(screen.getByLabelText("Title of work 1"), "Blue Hill");
    await send(user);
    expect(await screen.findByText("Waiting for review")).toBeInTheDocument();
    expect(xhr.requests).toHaveLength(1);
    expect(xhr.requests[0]).toMatchObject({ method: "POST", url: `${SLOT(0)}/image` });
    expect(xhr.requests[0].file.name).toBe("a.jpg");
    expect(api.calls(`PUT ${SLOT(0)}`)[0].body).toEqual({ title: "Blue Hill" });
    const order = api.all().map((c) => c.key);
    expect(order.indexOf(SAVE)).toBeLessThan(order.indexOf(`PUT ${SLOT(0)}`));
    expect(order.indexOf(`PUT ${SLOT(0)}`)).toBeLessThan(order.indexOf(SUBMIT));
  });

  it("shows why a photo is refused before it leaves the browser", async () => {
    const xhr = mockUploads(() => ({ body: saved(0) }));
    const { user } = await open();
    const big = imageFile("big.jpg", "image/jpeg", 16 * 1024 * 1024);
    await pick(user, 1, big);
    expect(screen.getByRole("alert")).toHaveTextContent("Image is too large. The maximum size is 15 MB.");
    expect(screen.queryByRole("img", { name: /Preview/ })).not.toBeInTheDocument();
    expect(xhr.requests).toHaveLength(0);
  });

  it("does not submit when an upload fails, shows the server's words, and retries only that photo", async () => {
    let attempt = 0;
    const xhr = mockUploads((req) =>
      req.url.includes("/1/") && attempt++ === 0
        ? { status: 413, body: { detail: "Image dimensions are too large. The maximum is 40 megapixels." } }
        : { body: saved(req.url.includes("/1/") ? 1 : 0) },
    );
    const { api, user } = await open();
    await pick(user, 1, imageFile("a.jpg"));
    await pick(user, 2, imageFile("b.jpg"));
    await user.type(screen.getByLabelText("Title of work 1"), "One");
    await user.type(screen.getByLabelText("Title of work 2"), "Two");
    await send(user);
    expect(await screen.findByText("Image dimensions are too large. The maximum is 40 megapixels.")).toBeInTheDocument();
    expect(screen.getByText(/A photo didn’t upload/)).toBeInTheDocument();
    expect(api.calls(SUBMIT)).toHaveLength(0);

    await send(user);
    expect(await screen.findByText("Waiting for review")).toBeInTheDocument();
    expect(xhr.requests.map((r) => r.url)).toEqual([`${SLOT(0)}/image`, `${SLOT(1)}/image`, `${SLOT(1)}/image`]);
  });

  it("removes a picked photo without calling the server", async () => {
    mockUploads(() => ({ body: saved(0) }));
    const { api, user } = await open();
    await pick(user, 1, imageFile());
    await user.click(screen.getByRole("button", { name: "Remove work 1" }));
    expect(screen.queryByRole("img", { name: /Preview/ })).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
    expect(api.all().filter((c) => c.method === "DELETE")).toHaveLength(0);
  });

  it("shows a draft's saved photos, and removing one deletes it on the server", async () => {
    const draft = { ...submitted(), status: "draft", works: [saved(1, { title: "Old one" })] };
    const { api, user } = await open({ [GET_APP]: { body: draft }, [`DELETE ${SLOT(1)}/image`]: { status: 204 } });
    expect(screen.getByRole("img", { name: "Preview of Old one" })).toHaveAttribute("src", "https://cdn.example/1-p.webp");
    expect(screen.getByLabelText("Title of work 2")).toHaveValue("Old one");
    await user.click(screen.getByRole("button", { name: "Remove work 2" }));
    await waitFor(() => expect(screen.queryByRole("img", { name: /Preview/ })).not.toBeInTheDocument());
    expect(api.calls(`DELETE ${SLOT(1)}/image`)).toHaveLength(1);
  });

  it("shows the sent works on the confirmation", async () => {
    mockUploads(() => ({ body: saved(0) }));
    const { user } = await open({ [SUBMIT]: { body: submitted({ works: [saved(0, { title: "Blue Hill" })] }) } });
    await send(user);
    expect(await screen.findByRole("img", { name: "Blue Hill" })).toHaveAttribute("src", "https://cdn.example/0-p.webp");
  });
});
