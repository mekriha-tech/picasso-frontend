import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ArtistRequestLink from "@/components/ArtistRequestLink";
import BecomeAnArtistPage from "./page";
import { ARTIST_ME, BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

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
