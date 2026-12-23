import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NewArtworkPage from "./page";
import EditArtworkPage from "../[id]/page";
import { imageFile, loggedIn, mockApi, mockUploads, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useParams: () => ({ id: "w-9" }),
  usePathname: () => "/studio/artworks/new",
}));

const BASE = "/api/v1/studio/artworks";
const CREATED = { id: "w-9", slug: "dawn", title: "Dawn", listing_type: "display", status: "draft", approved: false };
const photoResponse = (name, n) => ({ status: 201, body: { uploaded: [{ id: `i-${n}`, url: `https://cdn/${name}`, preview_url: `https://cdn/p-${name}`, sort_order: n, is_primary: n === 0 }], failed: [] } });

beforeEach(() => {
  loggedIn();
  nav.push.mockClear();
  globalThis.URL.createObjectURL ??= () => "blob:test";
  globalThis.URL.revokeObjectURL ??= () => {};
});
afterEach(resetSession);

async function fillTitle(user) {
  await user.type(screen.getByLabelText(/^Title/), "Dawn");
}

describe("Add artwork page", () => {
  it("shows the protection notice and the photo area together with the details", () => {
    render(<NewArtworkPage />);
    expect(screen.getByRole("heading", { name: "How we protect your work" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Photos" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save draft" })).toBeInTheDocument();
  });

  it("still saves a draft with details only", async () => {
    const api = mockApi({ [`POST ${BASE}`]: { status: 201, body: CREATED } });
    const user = userEvent.setup();
    render(<NewArtworkPage />);
    await fillTitle(user);
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/studio/artworks/w-9"));
    expect(api.calls(`POST ${BASE}`)).toHaveLength(1);
  });

  it("previews chosen photos, lets one be removed, then creates the draft and uploads in order", async () => {
    const api = mockApi({ [`POST ${BASE}`]: { status: 201, body: CREATED } });
    const xhr = mockUploads((req) => photoResponse(req.file.name, xhr.requests.length - 1));
    const user = userEvent.setup();
    render(<NewArtworkPage />);
    await user.upload(screen.getByLabelText("Choose photos"), [imageFile("a.jpg"), imageFile("b.jpg"), imageFile("c.jpg")]);
    const chosen = () => within(screen.getByRole("list", { name: "Chosen photos" })).getAllByRole("listitem");
    expect(chosen()).toHaveLength(3);
    expect(screen.getByText("Main photo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove b.jpg" }));
    expect(chosen()).toHaveLength(2);

    await fillTitle(user);
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/studio/artworks/w-9"));
    expect(api.calls(`POST ${BASE}`)).toHaveLength(1);
    expect(xhr.requests.map((r) => [r.url, r.file.name])).toEqual([
      [`${BASE}/w-9/images`, "a.jpg"],
      [`${BASE}/w-9/images`, "c.jpg"],
    ]);
  });

  it("rejects a wrong file type before anything is sent", async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<NewArtworkPage />);
    await user.upload(screen.getByLabelText("Choose photos"), imageFile("notes.pdf", "application/pdf"));
    expect(screen.getByRole("alert")).toHaveTextContent("notes.pdf: That file is not a JPEG, PNG or WebP image.");
    expect(screen.queryByRole("list", { name: "Chosen photos" })).not.toBeInTheDocument();
  });

  it("keeps the draft, never creates a second one, and offers a retry for just the failed photo", async () => {
    const api = mockApi({
      [`POST ${BASE}`]: { status: 201, body: CREATED },
      [`GET ${BASE}/w-9`]: { body: CREATED },
      [`GET ${BASE}/w-9/images`]: { body: [] },
      "GET /api/v1/studio/overview": { body: { licence_accepted: true } },
    });
    let attempt = 0;
    const xhr = mockUploads((req) => {
      attempt += 1;
      if (req.file.name === "bad.jpg" && attempt === 2) return { status: 503, body: { detail: "Image storage is unavailable right now. Please try again." } };
      return photoResponse(req.file.name, 0);
    });
    const user = userEvent.setup();
    const first = render(<NewArtworkPage />);
    await user.upload(screen.getByLabelText("Choose photos"), [imageFile("ok.jpg"), imageFile("bad.jpg")]);
    await fillTitle(user);
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/studio/artworks/w-9"));
    expect(xhr.requests).toHaveLength(2); // both were tried, in order, once each
    first.unmount();

    render(<EditArtworkPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("1 photo didn't upload: bad.jpg");
    expect(screen.getByText("Image storage is unavailable right now. Please try again.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry bad.jpg" }));
    await waitFor(() => expect(xhr.requests).toHaveLength(3));
    expect(xhr.requests[2].file.name).toBe("bad.jpg");
    expect(api.calls(`POST ${BASE}`)).toHaveLength(1);
  });
});
