import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "./page";
import { ARTIST_ME, BUYER_ME, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  usePathname: () => "/login",
}));

const CHECK = "POST /api/v1/auth/check-email";
const LOGIN = "POST /api/v1/auth/login";
const ME = "GET /api/v1/auth/me";

beforeEach(() => window.history.replaceState({}, "", "/login"));
afterEach(resetSession);

async function logIn() {
  const user = userEvent.setup();
  render(<LoginPage />);
  await user.type(screen.getByLabelText("Email"), "elena@example.com");
  await user.click(screen.getByRole("button", { name: "Continue" }));
  await user.type(await screen.findByLabelText("Password"), "Whatever1");
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

describe("login redirects", () => {
  it("sends a flagged (temporary password) login straight to /change-password", async () => {
    mockApi({
      [CHECK]: { body: { exists: true } },
      [LOGIN]: { body: { access_token: "t", user: { ...ARTIST_ME, must_change_password: true } } },
    });
    await logIn();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/change-password"));
  });

  it("keeps ?next= across the forced change", async () => {
    window.history.replaceState({}, "", "/login?next=%2Fartworks%2Fblue");
    mockApi({
      [CHECK]: { body: { exists: true } },
      [LOGIN]: { body: { access_token: "t", user: { ...ARTIST_ME, must_change_password: true } } },
    });
    await logIn();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/change-password?next=%2Fartworks%2Fblue"));
  });

  it("sends artists to the studio and buyers to /home", async () => {
    const api = mockApi({
      [CHECK]: { body: { exists: true } },
      [LOGIN]: { body: { access_token: "t", user: { id: "u-1" } } },
      [ME]: { body: ARTIST_ME },
    });
    await logIn();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/studio"));
    nav.push.mockClear();
    resetSession();
    api.set(ME, { body: BUYER_ME });
    document.body.innerHTML = "";
    await logIn();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/home"));
  });
});

describe("sign-in options", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("offers no Apple or Facebook button, and links the terms and privacy policy", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    render(<LoginPage />);
    expect(screen.queryByRole("button", { name: /apple|facebook/i })).not.toBeInTheDocument();
    expect(screen.queryByText("Or continue with")).not.toBeInTheDocument();
    expect(screen.getByText(/By continuing you agree/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy");
  });
});

describe("signing up from the login page", () => {
  afterEach(() => vi.unstubAllEnvs());
  const signup = () => screen.getByRole("link", { name: "Sign up with email" });

  it("offers one secondary sign-up line, under a Log in heading", () => {
    render(<LoginPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Log in");
    expect(signup()).toHaveAttribute("href", "/signup");
    expect(screen.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  });

  it("keeps the return address and the typed email", async () => {
    window.history.replaceState({}, "", "/login?next=%2Fartworks%2Fblue");
    const user = userEvent.setup();
    render(<LoginPage />);
    expect(signup()).toHaveAttribute("href", "/signup?next=%2Fartworks%2Fblue");
    await user.type(screen.getByLabelText("Email"), "new@example.com");
    expect(signup()).toHaveAttribute("href", "/signup?email=new%40example.com&next=%2Fartworks%2Fblue");
  });

  it("says Google works for a first visit, only when Google is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    const first = render(<LoginPage />);
    expect(screen.queryByText(/Google works too/)).not.toBeInTheDocument();
    first.unmount();
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "client-id");
    render(<LoginPage />);
    expect(screen.getByText("First time here? Google works too: it creates your account.")).toBeInTheDocument();
  });
});
