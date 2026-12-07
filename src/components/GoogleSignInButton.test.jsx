import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GoogleSignInButton from "./GoogleSignInButton";
import { SignupForm } from "./SignupForm";
import LoginPage from "@/app/login/page";
import { getAccessToken } from "@/lib/auth-api";
import { ARTIST_ME, BUYER_ME, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/login",
}));

const GOOGLE = "POST /api/v1/auth/google";
const ME = "GET /api/v1/auth/me";

let google;
beforeEach(() => {
  window.history.replaceState({}, "", "/login");
  google = { initialize: vi.fn(), renderButton: vi.fn() };
  window.google = { accounts: { id: google } };
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "client-123");
});
afterEach(() => {
  resetSession();
  vi.unstubAllEnvs();
  delete window.google;
});

// Renders the button and plays Google handing back an ID token.
async function signInWithGoogle() {
  render(<GoogleSignInButton />);
  await waitFor(() => expect(google.initialize).toHaveBeenCalled());
  await google.initialize.mock.calls[0][0].callback({ credential: "google-id-token" });
}

describe("GoogleSignInButton", () => {
  it("is hidden everywhere when the client ID is unset", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    for (const page of [<LoginPage key="l" />, <SignupForm key="s" />]) {
      const view = render(page);
      expect(screen.queryByTestId("google-button")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /google/i })).not.toBeInTheDocument();
      view.unmount();
    }
    expect(google.initialize).not.toHaveBeenCalled();
  });

  it("renders on login and signup when configured", async () => {
    const login = render(<LoginPage />);
    expect(screen.getByTestId("google-button")).toBeInTheDocument();
    login.unmount();
    render(<SignupForm />);
    expect(screen.getByTestId("google-button")).toBeInTheDocument();
    await waitFor(() =>
      expect(google.renderButton).toHaveBeenLastCalledWith(
        expect.any(HTMLElement),
        expect.objectContaining({ text: "signup_with" }),
      ),
    );
    expect(google.initialize.mock.calls.at(-1)[0].client_id).toBe("client-123");
  });

  it("sends the ID token, stores the access token and lands an artist in the studio", async () => {
    const api = mockApi({
      [GOOGLE]: { body: { access_token: "g-token", user: { id: "u-1", must_change_password: false } } },
      [ME]: { body: ARTIST_ME },
    });
    await signInWithGoogle();
    expect(api.calls(GOOGLE)[0].body).toEqual({ id_token: "google-id-token" });
    expect(getAccessToken()).toBe("g-token");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/studio"));
  });

  it("honours ?next=", async () => {
    window.history.replaceState({}, "", "/login?next=%2Fartworks%2Fblue");
    mockApi({ [GOOGLE]: { body: { access_token: "g", user: {} } }, [ME]: { body: BUYER_ME } });
    await signInWithGoogle();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/artworks/blue"));
  });

  it("follows must_change_password from the response", async () => {
    mockApi({ [GOOGLE]: { body: { access_token: "g", user: { must_change_password: true } } } });
    await signInWithGoogle();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/change-password"));
  });

  it.each(["Google sign-in failed", "Invalid email or password"])("shows generic copy for a 401 (%s)", async (detail) => {
    mockApi({ [GOOGLE]: { status: 401, body: { detail } } });
    await signInWithGoogle();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/sign you in with Google/);
    expect(alert).not.toHaveTextContent(/password/);
    expect(getAccessToken()).toBeNull();
  });

  it("shows the API error and stays logged out", async () => {
    mockApi({ [GOOGLE]: { status: 503, body: { detail: "Google sign-in is not configured" } } });
    await signInWithGoogle();
    expect(await screen.findByRole("alert")).toHaveTextContent("Google sign-in is not configured");
    expect(nav.push).not.toHaveBeenCalled();
    expect(getAccessToken()).toBeNull();
  });
});
