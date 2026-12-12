import { act, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LandingPage from "@/app/page";
import SessionGuard from "@/components/SessionGuard";
import LandingGate, { GIVE_UP_MS, PRE_PAINT } from "./LandingGate";
import SiteHeader from "./SiteHeader";
import { ARTIST_ME, BUYER_ME, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  usePathname: () => "/",
}));
vi.mock("@/lib/catalogue-server", () => ({ getLandingData: async () => ({ artworks: { items: [] } }) }));

const REFRESH = "POST /api/v1/auth/refresh";
const ME = "GET /api/v1/auth/me";
// A returning visitor after a reload: only the hint is stored, the token is not.
const returning = () => window.localStorage.setItem("picasso_has_session", "1");
const gate = () => screen.getByText("Join Canvico").closest("[class~='group/landing']");
const landing = () =>
  render(
    <LandingGate>
      <p>Join Canvico</p>
    </LandingGate>,
  );

beforeEach(() => {
  nav.push.mockClear();
  nav.replace.mockClear();
});
afterEach(() => {
  resetSession();
  vi.useRealTimers();
});

describe("landing page", () => {
  it("is still rendered on the server, with nothing hidden", async () => {
    const html = renderToString(await LandingPage());
    expect(html).toContain("Enter Gallery");
    expect(html).toContain("Log in to see more");
    expect(html).not.toMatch(/data-restoring=/);
  });

  it("is left alone for a visitor who never logged in", () => {
    const api = mockApi({});
    landing();
    expect(gate()).not.toHaveAttribute("data-restoring");
    expect(api.fn).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it.each([
    ["collector", BUYER_ME],
    ["artist", ARTIST_ME],
  ])("restores the session and sends a %s to /home without showing the landing", async (_, me) => {
    returning();
    const api = mockApi({ [REFRESH]: { body: { access_token: "t" } }, [ME]: { body: me } });
    landing();
    expect(gate()).toHaveAttribute("data-restoring");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/home"));
    expect(gate()).toHaveAttribute("data-restoring");
    expect(api.calls(REFRESH)).toHaveLength(1);
  });

  it("shows the landing for an expired session, once and with no redirect", async () => {
    returning();
    const api = mockApi({ [REFRESH]: { status: 401, body: { detail: "Invalid token" } } });
    landing();
    await waitFor(() => expect(gate()).not.toHaveAttribute("data-restoring"));
    expect(nav.replace).not.toHaveBeenCalled();
    expect(api.fn).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("picasso_has_session")).toBeNull();
  });

  it("shows the landing when the server cannot be reached", async () => {
    returning();
    mockApi({ [REFRESH]: { networkError: true } });
    landing();
    await waitFor(() => expect(gate()).not.toHaveAttribute("data-restoring"));
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("gives up waiting on a server that does not answer", async () => {
    vi.useFakeTimers();
    returning();
    let answer;
    mockApi({ [REFRESH]: () => new Promise((resolve) => (answer = resolve)) });
    landing();
    act(() => vi.advanceTimersByTime(GIVE_UP_MS));
    expect(gate()).not.toHaveAttribute("data-restoring");
    // Settle the shared refresh so it does not leak into the next test.
    await act(async () => answer({ status: 401, body: { detail: "Invalid token" } }));
  });

  it("sends a temporary-password user to change it, not to /home", async () => {
    returning();
    window.history.replaceState({}, "", "/");
    mockApi({
      [REFRESH]: { body: { access_token: "t" } },
      [ME]: { body: { ...BUYER_ME, must_change_password: true } },
    });
    render(
      <SessionGuard>
        <LandingGate>
          <p>Join Canvico</p>
        </LandingGate>
      </SessionGuard>,
    );
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/change-password"));
    expect(nav.replace).not.toHaveBeenCalledWith("/home");
    expect(screen.queryByText("Join Canvico")).not.toBeInTheDocument();
  });
});

describe("pre-paint script", () => {
  const run = () => {
    const node = document.createElement("div");
    new Function("document", PRE_PAINT)({ currentScript: { parentNode: node } });
    return node;
  };

  it("hides the landing only when a session hint is stored, and not for ever", () => {
    vi.useFakeTimers();
    expect(run()).not.toHaveAttribute("data-restoring");
    returning();
    const node = run();
    expect(node).toHaveAttribute("data-restoring");
    vi.advanceTimersByTime(GIVE_UP_MS);
    expect(node).not.toHaveAttribute("data-restoring");
  });
});

describe("header logo", () => {
  it("goes to / for visitors and /home when signed in", async () => {
    mockApi({});
    const { unmount } = render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "Canvico" })).toHaveAttribute("href", "/");
    unmount();

    returning();
    mockApi({ [REFRESH]: { body: { access_token: "t" } }, [ME]: { body: BUYER_ME } });
    render(<SiteHeader />);
    await waitFor(() => expect(screen.getByRole("link", { name: "Canvico" })).toHaveAttribute("href", "/home"));
  });
});
