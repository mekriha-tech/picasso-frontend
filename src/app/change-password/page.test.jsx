import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ChangePasswordPage from "./page";
import { ARTIST_ME, BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  usePathname: () => "/change-password",
}));

const ME = "GET /api/v1/auth/me";
const CHANGE = "POST /api/v1/auth/password/change";

beforeEach(() => window.history.replaceState({}, "", "/change-password"));
afterEach(resetSession);

async function submit(user) {
  await user.type(screen.getByLabelText("Current password"), "Temp-Pass1");
  await user.type(screen.getByLabelText("New password"), "Brand-New1");
  await user.type(screen.getByLabelText("Confirm new password"), "Brand-New1");
  await user.click(screen.getByRole("button", { name: "Change password" }));
}

describe("/change-password", () => {
  it("sends logged-out visitors to login", async () => {
    mockApi({});
    render(<ChangePasswordPage />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login?next=%2Fchange-password"));
  });

  it("never shows the form to a user without the flag", async () => {
    loggedIn();
    mockApi({ [ME]: { body: ARTIST_ME } });
    render(<ChangePasswordPage />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/studio"));
    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
  });

  it("explains the situation and shows the form to a flagged user", async () => {
    loggedIn();
    mockApi({ [ME]: { body: { ...ARTIST_ME, must_change_password: true } } });
    render(<ChangePasswordPage />);
    expect(await screen.findByLabelText("Current password")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Choose a new password");
    expect(
      screen.getByText("Your account was set up for you. Choose your own password to continue."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("success lands artists on the studio", async () => {
    loggedIn();
    const api = mockApi({
      [ME]: [{ body: { ...ARTIST_ME, must_change_password: true } }, { body: ARTIST_ME }],
      [CHANGE]: { body: { access_token: "t2", user: { id: "u-1" } } },
    });
    render(<ChangePasswordPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Current password");
    await submit(user);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/studio"));
    expect(api.calls(CHANGE)).toHaveLength(1);
  });

  it("success lands everyone else on /home", async () => {
    loggedIn();
    mockApi({
      [ME]: [{ body: { ...BUYER_ME, must_change_password: true } }, { body: BUYER_ME }],
      [CHANGE]: { body: { access_token: "t2", user: { id: "u-2" } } },
    });
    render(<ChangePasswordPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Current password");
    await submit(user);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/home"));
  });

  it("success continues to ?next= when present, ignoring unsafe values", async () => {
    loggedIn();
    window.history.replaceState({}, "", "/change-password?next=%2Fartworks%2Fblue");
    mockApi({
      [ME]: [{ body: { ...ARTIST_ME, must_change_password: true } }, { body: ARTIST_ME }],
      [CHANGE]: { body: { access_token: "t2", user: { id: "u-1" } } },
    });
    render(<ChangePasswordPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Current password");
    await submit(user);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/artworks/blue"));
  });

  it("ignores an open-redirect ?next=", async () => {
    loggedIn();
    window.history.replaceState({}, "", "/change-password?next=%2F%2Fevil.example");
    mockApi({
      [ME]: [{ body: { ...ARTIST_ME, must_change_password: true } }, { body: ARTIST_ME }],
      [CHANGE]: { body: { access_token: "t2", user: { id: "u-1" } } },
    });
    render(<ChangePasswordPage />);
    const user = userEvent.setup();
    await screen.findByLabelText("Current password");
    await submit(user);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/studio"));
  });

  it("signs out", async () => {
    loggedIn();
    const api = mockApi({
      [ME]: { body: { ...ARTIST_ME, must_change_password: true } },
      "POST /api/v1/auth/logout": { status: 200, body: {} },
    });
    render(<ChangePasswordPage />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/login"));
    expect(api.calls("POST /api/v1/auth/logout")).toHaveLength(1);
  });
});
