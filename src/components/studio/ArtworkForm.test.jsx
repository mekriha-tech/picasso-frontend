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
  it("creates a draft sending only filled fields, money as a string and year as a number", async () => {
    loggedIn();
    const api = mockApi({ [POST]: (req) => ({ status: 201, body: { id: "w-9", status: "draft", ...req.body } }) });
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(<ArtworkForm onSaved={onSaved} />);
    await user.type(screen.getByLabelText(/^Title/), "Dawn");
    await user.type(screen.getByLabelText("Year"), "2025");
    await user.type(screen.getByLabelText("Price (₹)"), "16000.50");
    await user.click(screen.getByRole("button", { name: "Create draft" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(api.calls(POST)[0].body).toEqual({ title: "Dawn", year: 2025, listing_type: "sale", price: "16000.50" });
    expect(onSaved.mock.calls[0][1]).toEqual({ created: true });
  });

  it("does not offer auction, and hides the price for display-only works", async () => {
    const user = userEvent.setup();
    render(<ArtworkForm />);
    expect(screen.getByRole("option", { name: "For sale" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /auction/i })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Listing type"), "display");
    expect(screen.queryByLabelText("Price (₹)")).not.toBeInTheDocument();
  });

  it("shows client validation inline and focuses the first bad field", async () => {
    const api = mockApi({});
    const user = userEvent.setup();
    render(<ArtworkForm />);
    await user.type(screen.getByLabelText("Year"), "24");
    await user.type(screen.getByLabelText("Width (cm)"), "wide");
    await user.type(screen.getByLabelText("Price (₹)"), "16,000");
    await user.click(screen.getByRole("button", { name: "Create draft" }));
    expect(screen.getByLabelText(/^Title/)).toHaveAccessibleDescription(/Give the artwork a title/);
    expect(screen.getByLabelText("Year")).toHaveAccessibleDescription(/four-digit/);
    expect(screen.getByLabelText("Width (cm)")).toHaveAccessibleDescription(/centimetres/);
    expect(screen.getByLabelText("Price (₹)")).toHaveAccessibleDescription(/plain number/);
    expect(screen.getByLabelText(/^Title/)).toHaveFocus();
    expect(api.fn).not.toHaveBeenCalled();
  });

  it("requires a price above zero for works for sale, with the API's copy", async () => {
    const api = mockApi({});
    const user = userEvent.setup();
    render(<ArtworkForm />);
    await user.type(screen.getByLabelText(/^Title/), "Dawn");
    await user.click(screen.getByRole("button", { name: "Create draft" }));
    expect(screen.getByLabelText("Price (₹)")).toHaveAccessibleDescription(/A price is required for items listed for sale/);
    await user.type(screen.getByLabelText("Price (₹)"), "0.00");
    await user.click(screen.getByRole("button", { name: "Create draft" }));
    expect(screen.getByLabelText("Price (₹)")).toHaveAccessibleDescription(/greater than 0/);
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
    mockApi({ [PATCH]: { status: 409, body: { detail: "The price of a reserved artwork cannot be changed." } } });
    const user = userEvent.setup();
    render(<ArtworkForm artwork={ARTWORK} />);
    await user.clear(screen.getByLabelText("Price (₹)"));
    await user.type(screen.getByLabelText("Price (₹)"), "17000");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The price of a reserved artwork cannot be changed.");
  });

  it.each(["reserved", "sold"])("locks title, price and listing type when %s", async (status) => {
    loggedIn();
    const api = mockApi({ [PATCH]: (req) => ({ body: { ...ARTWORK, status, ...req.body } }) });
    const user = userEvent.setup();
    render(<ArtworkForm artwork={{ ...ARTWORK, status }} />);
    expect(screen.getByLabelText(/^Title/)).toBeDisabled();
    expect(screen.getByLabelText("Price (₹)")).toBeDisabled();
    expect(screen.getByLabelText("Listing type")).toBeDisabled();
    expect(screen.getByText(/title, price and listing type can no longer be changed/)).toBeInTheDocument();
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
