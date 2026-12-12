import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import StudioOverviewPage from "./page";
import { ARTIST_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

vi.mock("@/components/studio/StudioShell", () => ({ useStudioUser: () => ARTIST_ME }));

const NOTICE = "You’ll appear publicly once your first artwork is approved.";
const overview = (by_status) => ({ total: 0, by_status, by_listing_type: { sale: 0, display: 0 }, recent: [] });

function show(by_status) {
  loggedIn();
  mockApi({ "GET /api/v1/studio/overview": { body: overview(by_status) } });
  render(<StudioOverviewPage />);
}

afterEach(() => resetSession());

describe("studio: not public yet", () => {
  it("says so while no work has been approved", async () => {
    show({ draft: 2, pending_review: 1, published: 0, reserved: 0, sold: 0 });
    expect(await screen.findByText(NOTICE)).toBeInTheDocument();
  });

  it.each(["published", "reserved", "sold"])("stays quiet once a work is %s", async (status) => {
    show({ draft: 0, published: 0, reserved: 0, sold: 0, [status]: 1 });
    await screen.findByRole("region", { name: "By status" });
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
  });
});
