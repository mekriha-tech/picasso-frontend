import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import EditArtworkPage from "@/app/studio/artworks/[id]/page";
import MyArtworksPage from "@/app/studio/artworks/page";
import { permissions } from "@/lib/artwork-status";
import { loggedIn, mockApi, resetSession } from "@/test/api-mock";

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "w-1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/studio/artworks/w-1",
}));

const BASE = "/api/v1/studio/artworks";
const ONE = `${BASE}/w-1`;
const PHOTOS = [
  { id: "i-1", url: "https://cdn.example/1.webp", preview_url: null, sort_order: 0, is_primary: true },
  { id: "i-2", url: "https://cdn.example/2.webp", preview_url: null, sort_order: 1, is_primary: false },
];
// A full artwork as picasso-backend#62 returns it.
const WORK = {
  id: "w-1", slug: "blue", title: "Blue", description: "Evening.", year: 2024, medium: "Oil", dimensions: null,
  width_cm: null, height_cm: null, category: null, listing_type: "display", price: null, sold: false,
  status: "draft", approved: false, review_note: null,
};

afterEach(resetSession);

async function open(overrides = {}, routes = {}) {
  loggedIn();
  const api = mockApi({
    [`GET ${ONE}`]: { body: { ...WORK, ...overrides } },
    [`GET ${ONE}/images`]: { body: PHOTOS },
    ...routes,
  });
  const user = userEvent.setup();
  render(<EditArtworkPage />);
  await screen.findByRole("heading", { name: "Blue", level: 1 });
  return { api, user };
}

const button = (name) => screen.queryByRole("button", { name });
const photoControls = () => screen.queryAllByRole("button", { name: /photo/i });

describe("draft, not yet approved", () => {
  it("submits for review instead of publishing, and locks the page once in review", async () => {
    const { api, user } = await open({}, { [`POST ${ONE}/submit`]: { body: { ...WORK, status: "pending_review" } } });
    expect(button("Publish")).not.toBeInTheDocument();
    expect(button("Delete")).toBeEnabled();
    expect(photoControls().length).toBeGreaterThan(0);

    await user.click(button("Submit for review"));
    expect(await screen.findByText("In review")).toBeInTheDocument();
    expect(api.calls(`POST ${ONE}/submit`)).toHaveLength(1);
    expect(screen.getByLabelText(/^Title/)).toBeDisabled();
  });

  it("shows the admin's note when sent back, and the API's refusal if submit fails", async () => {
    const { user } = await open(
      { review_note: "Please add a sharper photo." },
      { [`POST ${ONE}/submit`]: { status: 409, body: { detail: "This artwork is already waiting for review." } } },
    );
    expect(screen.getByText("Sent back by Canvico")).toBeInTheDocument();
    expect(screen.getByText("Please add a sharper photo.")).toBeInTheDocument();
    await user.click(button("Submit for review"));
    expect(await screen.findByRole("alert")).toHaveTextContent("already waiting for review");
  });

  it("keeps the checklist", async () => {
    await open({ year: null });
    expect(screen.getByRole("list", { name: "Publish checklist" })).toHaveTextContent("The year it was made (missing)");
    expect(button("Submit for review")).toBeDisabled();
  });
});

describe("in review", () => {
  it("allows only Withdraw and Delete", async () => {
    const { user } = await open(
      { status: "pending_review" },
      { [`POST ${ONE}/withdraw`]: { body: WORK } },
    );
    expect(screen.getByText("In review")).toBeInTheDocument();
    for (const label of [/^Title/, "Description", "Year", "Medium", "Category"]) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }
    expect(button("Save changes")).not.toBeInTheDocument();
    expect(button("Add photos")).not.toBeInTheDocument();
    expect(photoControls()).toHaveLength(0);
    expect(screen.getByRole("list", { name: "Photos of this artwork" }).querySelectorAll("img")).toHaveLength(2);
    expect(screen.getAllByText(/waiting for review, so it can't be changed/).length).toBeGreaterThan(0);
    expect(button("Delete")).toBeEnabled();

    await user.click(button("Withdraw"));
    expect(await screen.findByRole("button", { name: "Submit for review" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toBeEnabled();
    expect(button("Add photos")).toBeInTheDocument();
  });
});

describe("approved", () => {
  it("allows only the description and Unlist / Republish", async () => {
    const approved = { ...WORK, status: "published", approved: true, listing_type: "sale", price: "16000.00" };
    const { api, user } = await open(approved, {
      [`PATCH ${ONE}`]: (req) => ({ body: { ...approved, ...req.body } }),
      [`POST ${ONE}/unlist`]: { body: { ...approved, status: "unlisted", description: "New words." } },
      [`POST ${ONE}/publish`]: { body: approved },
    });
    expect(screen.getByLabelText(/^Title/)).toBeDisabled();
    expect(screen.getByLabelText("Year")).toBeDisabled();
    expect(screen.getByLabelText("Description")).toBeEnabled();
    expect(screen.getByText(/only its description can be changed\. Contact us/)).toBeInTheDocument();
    expect(screen.getByText(/photos can't be changed\. Contact us/)).toBeInTheDocument();
    expect(screen.getByText(/can't delete it\. Contact us/)).toBeInTheDocument();
    expect(button("Delete")).not.toBeInTheDocument();
    expect(photoControls()).toHaveLength(0);
    expect(screen.getByText("₹ 16,000")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Description"));
    await user.type(screen.getByLabelText("Description"), "New words.");
    await user.click(button("Save changes"));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(api.calls(`PATCH ${ONE}`)[0].body).toEqual({ description: "New words." });

    await user.click(button("Unlist"));
    await user.click(await screen.findByRole("button", { name: "Republish" }));
    await waitFor(() => expect(api.calls(`POST ${ONE}/publish`)).toHaveLength(1));
  });

  it("moved back to draft by an admin: still locked, submitted again to return", async () => {
    await open({ approved: true });
    expect(button("Submit for review")).toBeEnabled();
    expect(screen.getByLabelText(/^Title/)).toBeDisabled();
    expect(button("Delete")).not.toBeInTheDocument();
  });

  it("and in review: nothing editable, no delete", async () => {
    await open({ approved: true, status: "pending_review" });
    expect(screen.getByLabelText("Description")).toBeDisabled();
    expect(button("Withdraw")).toBeInTheDocument();
    expect(button("Delete")).not.toBeInTheDocument();
  });
});

describe("unlisted but never approved", () => {
  it("offers no publish or submit", async () => {
    await open({ status: "unlisted" });
    expect(screen.getByText(/hasn't been approved yet\. Contact us/)).toBeInTheDocument();
    expect(button(/publish|submit/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toBeEnabled();
  });
});

describe("backend without review (before picasso-backend#62)", () => {
  const { approved, review_note, ...OLD } = WORK;

  it("keeps Publish, full editing and photo controls", async () => {
    loggedIn();
    const api = mockApi({
      [`GET ${ONE}`]: { body: OLD },
      [`GET ${ONE}/images`]: { body: PHOTOS },
      [`POST ${ONE}/publish`]: { body: { ...OLD, status: "published" } },
    });
    const user = userEvent.setup();
    render(<EditArtworkPage />);
    await screen.findByRole("heading", { name: "Blue", level: 1 });
    expect(button(/submit/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toBeEnabled();
    expect(button("Add photos")).toBeInTheDocument();
    expect(button("Delete")).toBeEnabled();
    await user.click(button("Publish"));
    await waitFor(() => expect(api.calls(`POST ${ONE}/publish`)).toHaveLength(1));
  });

  it("restricts nothing extra on a published work", () => {
    expect(permissions({ ...OLD, status: "published" })).toMatchObject({ fields: "all", photos: true, canDelete: true });
  });
});

describe("artwork list", () => {
  it("labels works in review and flags ones sent back", async () => {
    loggedIn();
    mockApi({
      [`GET ${BASE}`]: {
        body: {
          items: [
            { ...WORK, id: "w-2", title: "Waiting", status: "pending_review" },
            { ...WORK, id: "w-3", title: "Returned", review_note: "Sharper photo please." },
          ],
          next_cursor: null,
        },
      },
    });
    render(<MyArtworksPage />);
    expect(await screen.findByRole("link", { name: /Waiting/ })).toHaveTextContent("In review");
    expect(screen.getByRole("link", { name: /Returned/ })).toHaveTextContent("Sent back");
  });
});
