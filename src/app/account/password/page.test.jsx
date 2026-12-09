import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PasswordPage from "./page";
import { getAccessToken } from "@/lib/auth-api";
import { ARTIST_ME, BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

// One router object for every render, as in Next (the page's effect depends on it).
const nav = vi.hoisted(() => {
  const router = { replace: vi.fn(), push: vi.fn() };
  return { ...router, router };
});
vi.mock("next/navigation", () => ({
  useRouter: () => nav.router,
  usePathname: () => "/account/password",
}));

const ME = "GET /api/v1/auth/me";
const CHANGE = "POST /api/v1/auth/password/change";
const SET = "POST /api/v1/auth/password/set";

let google;
beforeEach(() => {
  window.history.replaceState({}, "", "/account/password");
  google = { initialize: vi.fn(), renderButton: vi.fn() };
  window.google = { accounts: { id: google } };
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "client-123");
});
afterEach(() => {
  resetSession();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  delete window.google;
  nav.replace.mockClear();
});

const GOOGLE_ONLY = { ...BUYER_ME, has_password: false };
const WITH_PASSWORD = { ...BUYER_ME, has_password: true };

// Plays Google handing back a credential for the most recent initialize().
async function confirmWithGoogle(token = "fresh-google-token") {
  await waitFor(() => expect(google.initialize).toHaveBeenCalled());
  await act(async () => google.initialize.mock.calls.at(-1)[0].callback({ credential: token }));
}
async function fillNew(user, a = "Brand-New1", b = a) {
  await user.type(screen.getByLabelText("New password"), a);
  await user.type(screen.getByLabelText("Confirm new password"), b);
}

describe("/account/password", () => {
  it("sends logged-out visitors to login", async () => {
    mockApi({});
    render(<PasswordPage />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login?next=%2Faccount%2Fpassword"));
  });

  it("shows current, new and confirm fields when the account has a password", async () => {
    loggedIn();
    mockApi({ [ME]: { body: WITH_PASSWORD } });
    render(<PasswordPage />);
    const current = await screen.findByLabelText("Current password");
    expect(current).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByLabelText("New password")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("Confirm new password")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getAllByText(/at least 8 characters/).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("google-button")).not.toBeInTheDocument();
  });

  it("changes the password and replaces the session (artist too)", async () => {
    loggedIn();
    const api = mockApi({
      [ME]: { body: { ...ARTIST_ME, has_password: true } },
      [CHANGE]: { body: { access_token: "t2", user: { id: "u-1" } } },
    });
    render(<PasswordPage />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Current password"), "Old-Pass1");
    await fillNew(user);
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Password changed")).toBeInTheDocument();
    expect(api.calls(CHANGE)[0].body).toEqual({ current_password: "Old-Pass1", new_password: "Brand-New1" });
    expect(getAccessToken()).toBe("t2");
    expect(screen.getByRole("link", { name: "Done" })).toHaveAttribute("href", "/studio");
  });

  it("explains Google-only accounts and asks to confirm with Google first", async () => {
    loggedIn();
    mockApi({ [ME]: { body: GOOGLE_ONLY } });
    render(<PasswordPage />);
    expect(await screen.findByText(/You currently sign in with Google/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Confirm with Google/ })).toBeInTheDocument();
    expect(screen.getByTestId("google-button")).toBeInTheDocument();
    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("sets a password: Google credential then new password, then success", async () => {
    loggedIn();
    const api = mockApi({
      [ME]: [{ body: GOOGLE_ONLY }, { body: WITH_PASSWORD }],
      [SET]: { body: { access_token: "t3", user: { id: "u-2" } } },
    });
    render(<PasswordPage />);
    await screen.findByTestId("google-button");
    await confirmWithGoogle();
    const user = userEvent.setup();
    await fillNew(user);
    expect(window.location.href).not.toContain("Brand-New1");
    await user.click(screen.getByRole("button", { name: "Set password" }));
    expect(await screen.findByText("Password set")).toBeInTheDocument();
    expect(api.calls(SET)[0].body).toEqual({ google_credential: "fresh-google-token", new_password: "Brand-New1" });
    expect(getAccessToken()).toBe("t3");
  });

  it("checks length and matching before calling the API", async () => {
    loggedIn();
    const api = mockApi({ [ME]: { body: GOOGLE_ONLY } });
    render(<PasswordPage />);
    await screen.findByTestId("google-button");
    await confirmWithGoogle();
    const user = userEvent.setup();
    await fillNew(user, "short");
    await user.click(screen.getByRole("button", { name: "Set password" }));
    expect(await screen.findByText("Password must be at least 8 characters.")).toBeInTheDocument();
    await user.clear(screen.getByLabelText("New password"));
    await user.type(screen.getByLabelText("New password"), "Long-enough1");
    await user.click(screen.getByRole("button", { name: "Set password" }));
    expect(screen.getByText("The two passwords do not match.")).toBeInTheDocument();
    expect(api.calls(SET)).toHaveLength(0);
  });

  it("shows the backend's 401 text verbatim and asks for Google again", async () => {
    loggedIn();
    mockApi({
      [ME]: { body: GOOGLE_ONLY },
      "POST /api/v1/auth/refresh": { status: 401, body: { detail: "no" } },
      [SET]: { status: 401, body: { detail: "Google sign-in failed" } },
    });
    render(<PasswordPage />);
    await screen.findByTestId("google-button");
    await confirmWithGoogle();
    const user = userEvent.setup();
    await fillNew(user);
    await user.click(screen.getByRole("button", { name: "Set password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Google sign-in failed");
    expect(screen.getByRole("heading", { name: /Confirm with Google/ })).toBeInTheDocument();
  });

  it.each([
    [422, "Password must be at most 128 characters."],
    [503, "Google sign-in is not available."],
    [400, "This account already has a password. Use change password instead."],
  ])("shows a %s detail verbatim", async (status, detail) => {
    loggedIn();
    mockApi({ [ME]: { body: GOOGLE_ONLY }, [SET]: { status, body: { detail } } });
    render(<PasswordPage />);
    await screen.findByTestId("google-button");
    await confirmWithGoogle();
    const user = userEvent.setup();
    await fillNew(user);
    await user.click(screen.getByRole("button", { name: "Set password" }));
    expect(await screen.findByText(detail)).toBeInTheDocument();
    expect(screen.queryByText("Password set")).not.toBeInTheDocument();
  });

  it("asks to confirm with Google again if the form was left open too long", async () => {
    loggedIn();
    const api = mockApi({ [ME]: { body: GOOGLE_ONLY } });
    render(<PasswordPage />);
    await screen.findByTestId("google-button");
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now);
    await confirmWithGoogle();
    const user = userEvent.setup();
    await fillNew(user);
    Date.now.mockReturnValue(now + 5 * 60 * 1000);
    await user.click(screen.getByRole("button", { name: "Set password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/confirm with Google again/);
    expect(api.calls(SET)).toHaveLength(0);
    vi.restoreAllMocks();
  });

  it("treats a missing has_password (older backend) as an account with a password", async () => {
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME } });
    render(<PasswordPage />);
    expect(await screen.findByLabelText("Current password")).toBeInTheDocument();
  });
});
