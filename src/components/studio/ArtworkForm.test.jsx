import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ArtworkForm from "./ArtworkForm";
import { loggedIn, mockApi, resetSession } from "@/test/api-mock";

const ARTWORK = {
  id: "w-1",
  title: "Blue Hour",
  description: null,
  year: 2024,
  medium: "Oil",
  dimensions: null,
  width_cm: "60.00",
  height_cm: null,
  category: null,
  listing_type: "sale",
  price: "16000.00",
  status: "draft",
};
const POST = "POST /api/v1/studio/artworks";
const PATCH = "PATCH /api/v1/studio/artworks/w-1";

afterEach(resetSession);

describe("ArtworkForm", () => {
  it("creates a draft sending only filled fields, year as a number and no price or listing type", async () => {
    loggedIn();
    const api = mockApi({ [POST]: (req) => ({ status: 201, body: { id: "w-9", status: "draft", ...req.body } }) });
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(<ArtworkForm onSaved={onSaved} />);
    await user.type(screen.getByLabelText(/^Title/), "Dawn");
    await user.type(screen.getByLabelText("Year"), "2025");
    await user.click(screen.getByRole("button", { name: "Create draft" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(api.calls(POST)[0].body).toEqual({ title: "Dawn", year: 2025 });
    expect(onSaved.mock.calls[0][1]).toEqual({ created: true });
  });

  it("has no price or listing type inputs, and says who sets them", () => {
    render(<ArtworkForm />);
    expect(screen.queryByLabelText(/price/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/listing type/i)).not.toBeInTheDocument();
    expect(screen.getByText("Canvico decides whether a work is for sale, and sets its price.")).toBeInTheDocument();
  });

  it("shows an existing listing type and price read-only", () => {
    render(<ArtworkForm artwork={ARTWORK} />);
    expect(screen.getByText("For sale")).toBeInTheDocument();
    expect(screen.getByText("₹ 16,000")).toBeInTheDocument();
    expect(screen.getByText(/Set by Canvico/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/price/i)).not.toBeInTheDocument();
  });

  it("shows client validation inline and focuses the first bad field", async () => {
    const api = mockApi({});
    const user = userEvent.setup();
    render(<ArtworkForm />);
    await user.type(screen.getByLabelText("Year"), "24");
    await user.type(screen.getByLabelText("Width (cm)"), "wide");
    await user.click(screen.getByRole("button", { name: "Create draft" }));
    expect(screen.getByLabelText(/^Title/)).toHaveAccessibleDescription(/Give the artwork a title/);
    expect(screen.getByLabelText("Year")).toHaveAccessibleDescription(/four-digit/);
    expect(screen.getByLabelText("Width (cm)")).toHaveAccessibleDescription(/centimetres/);
    expect(screen.getByLabelText(/^Title/)).toHaveFocus();
    expect(api.fn).not.toHaveBeenCalled();
  });

  it("locks a work marked sold even if its status says otherwise", () => {
    render(<ArtworkForm artwork={{ ...ARTWORK, status: "unlisted", sold: true }} />);
    expect(screen.getByLabelText(/^Title/)).toBeDisabled();
  });

  it("edits only what changed and clears a field with null", async () => {
    loggedIn();
    const api = mockApi({ [PATCH]: (req) => ({ body: { ...ARTWORK, ...req.body } }) });
    const user = userEvent.setup();
    render(<ArtworkForm artwork={ARTWORK} />);
    await user.clear(screen.getByLabelText("Width (cm)"));
    await user.type(screen.getByLabelText("Medium"), " on linen");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    expect(api.calls(PATCH)[0].body).toEqual({ medium: "Oil on linen", width_cm: null });
  });

  it("shows API errors on their fields (object detail)", async () => {
    loggedIn();
    mockApi({ [PATCH]: { status: 422, body: { detail: { year: ["Year cannot be in the future."] } } } });
    const user = userEvent.setup();
    render(<ArtworkForm artwork={ARTWORK} />);
    await user.type(screen.getByLabelText("Medium"), "!");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByLabelText("Year")).toHaveAccessibleDescription(/in the future/));
  });

  it("shows string errors such as a 409 verbatim", async () => {
    loggedIn();
    mockApi({ [PATCH]: { status: 409, body: { detail: "This artwork has been approved, so only its description can be changed." } } });
    const user = userEvent.setup();
    render(<ArtworkForm artwork={ARTWORK} />);
    await user.type(screen.getByLabelText("Medium"), "!");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("has been approved");
  });

  it.each(["reserved", "sold"])("locks the title when %s on a backend without review", async (status) => {
    loggedIn();
    const api = mockApi({ [PATCH]: (req) => ({ body: { ...ARTWORK, status, ...req.body } }) });
    const user = userEvent.setup();
    render(<ArtworkForm artwork={{ ...ARTWORK, status }} />);
    expect(screen.getByLabelText(/^Title/)).toBeDisabled();
    expect(screen.getByText(/its title can no longer be changed/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Category"), "Landscape");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(api.calls(PATCH)).toHaveLength(1));
    expect(api.calls(PATCH)[0].body).toEqual({ category: "Landscape" });
  });

  it("warns about unsaved changes on link clicks and tab close, and stops after saving", async () => {
    loggedIn();
    mockApi({ [PATCH]: (req) => ({ body: { ...ARTWORK, ...req.body } }) });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const onClick = vi.fn((e) => e.preventDefault());
    const user = userEvent.setup();
    render(
      <>
        <a href="/studio/profile" onClick={onClick}>
          Profile
        </a>
        <ArtworkForm artwork={ARTWORK} />
      </>,
    );
    await user.click(screen.getByRole("link", { name: "Profile" }));
    expect(confirm).not.toHaveBeenCalled();
    onClick.mockClear();

    await user.type(screen.getByLabelText("Medium"), "!");
    await user.click(screen.getByRole("link", { name: "Profile" }));
    expect(confirm).toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    const unload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Saved.");
    const after = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });
});
