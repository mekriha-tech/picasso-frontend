import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import StudioProfilePage from "./page";
import { loggedIn, mockApi, resetSession } from "@/test/api-mock";

vi.mock("@/components/studio/PhotoUploader", () => ({ default: () => null }));
vi.mock("@/components/studio/ProfileForm", () => ({ default: () => null }));

afterEach(() => resetSession());

function show(by_status) {
  loggedIn();
  const api = mockApi({
    "GET /api/v1/me/artist-profile": { body: { slug: "elena-frost", display_name: "Elena Frost" } },
    "GET /api/v1/studio/overview": { body: { by_status } },
  });
  render(<StudioProfilePage />);
  return api;
}

describe("studio profile public link", () => {
  it("is offered once a work is approved", async () => {
    show({ sold: 1 });
    expect(await screen.findByRole("link", { name: "/artists/elena-frost" })).toBeInTheDocument();
  });

  it("is left out before that", async () => {
    const api = show({ draft: 3 });
    await screen.findByRole("heading", { name: "Profile" });
    await waitFor(() => expect(api.calls("GET /api/v1/studio/overview")).toHaveLength(1));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
