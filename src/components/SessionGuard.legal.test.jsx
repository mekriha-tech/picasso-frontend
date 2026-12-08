import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SessionGuard from "./SessionGuard";
import { ARTIST_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ path: "/", replace: vi.fn() }));
const router = vi.hoisted(() => ({}));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.path,
  useRouter: () => Object.assign(router, { replace: nav.replace }),
}));

beforeEach(() => nav.replace.mockClear());
afterEach(resetSession);

const guard = (path) => {
  nav.path = path;
  window.history.replaceState({}, "", path);
  loggedIn();
  mockApi({ "GET /api/v1/auth/me": { body: { ...ARTIST_ME, must_change_password: true } } });
  render(
    <SessionGuard>
      <p>page content</p>
    </SessionGuard>,
  );
};

describe("temporary-password guard", () => {
  it.each(["/privacy", "/terms"])("leaves %s readable", async (path) => {
    guard(path);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByText("page content")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("still redirects from other pages", async () => {
    guard("/artists");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/change-password?next=%2Fartists"));
    expect(screen.queryByText("page content")).not.toBeInTheDocument();
  });
});
