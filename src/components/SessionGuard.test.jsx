import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SessionGuard from "./SessionGuard";
import { authedRequest } from "@/lib/auth-api";
import { ARTIST_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), pathname: "/artworks/blue" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  usePathname: () => nav.pathname,
}));

const ME = "GET /api/v1/auth/me";
const FLAGGED = { ...ARTIST_ME, must_change_password: true };

beforeEach(() => {
  nav.pathname = "/artworks/blue";
  window.history.replaceState({}, "", "/artworks/blue?tab=1");
});
afterEach(resetSession);

describe("SessionGuard", () => {
  it("leaves logged-out visitors alone and never calls the API", () => {
    const api = mockApi({});
    render(
      <SessionGuard>
        <p>page</p>
      </SessionGuard>,
    );
    expect(screen.getByText("page")).toBeInTheDocument();
    expect(api.fn).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("never blocks a user without the flag", async () => {
    loggedIn();
    const api = mockApi({ [ME]: { body: ARTIST_ME } });
    render(
      <SessionGuard>
        <p>page</p>
      </SessionGuard>,
    );
    await waitFor(() => expect(api.calls(ME)).toHaveLength(1));
    expect(screen.getByText("page")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("replaces the page with a redirect for a flagged user, keeping where they were going", async () => {
    loggedIn();
    mockApi({ [ME]: { body: FLAGGED } });
    render(
      <SessionGuard>
        <p>page</p>
      </SessionGuard>,
    );
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/change-password?next=%2Fartworks%2Fblue%3Ftab%3D1"),
    );
    expect(screen.queryByText("page")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/change your password/i);
  });

  it("does not block the change-password page itself", async () => {
    loggedIn();
    nav.pathname = "/change-password";
    const api = mockApi({ [ME]: { body: FLAGGED } });
    render(
      <SessionGuard>
        <p>change form</p>
      </SessionGuard>,
    );
    expect(screen.getByText("change form")).toBeInTheDocument();
    expect(api.fn).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("sends the user to the page when ANY API call answers 403 password_change_required", async () => {
    loggedIn();
    mockApi({
      [ME]: { body: ARTIST_ME },
      "GET /api/v1/studio/overview": { status: 403, body: { detail: "password_change_required" } },
    });
    render(
      <SessionGuard>
        <p>page</p>
      </SessionGuard>,
    );
    await waitFor(() => expect(screen.getByText("page")).toBeInTheDocument());

    await expect(authedRequest("/api/v1/studio/overview", { method: "GET" })).rejects.toMatchObject({
      status: 403,
    });
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(expect.stringMatching(/^\/change-password\?next=/)));
    expect(screen.queryByText("page")).not.toBeInTheDocument();
  });

  it("ignores other 403s", async () => {
    loggedIn();
    mockApi({
      [ME]: { body: ARTIST_ME },
      "GET /api/v1/studio/overview": { status: 403, body: { detail: "Artist access required" } },
    });
    render(
      <SessionGuard>
        <p>page</p>
      </SessionGuard>,
    );
    await authedRequest("/api/v1/studio/overview", { method: "GET" }).catch(() => {});
    expect(nav.replace).not.toHaveBeenCalled();
    expect(screen.getByText("page")).toBeInTheDocument();
  });
});
