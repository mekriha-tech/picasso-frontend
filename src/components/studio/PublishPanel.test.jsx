import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import DeleteArtwork from "./DeleteArtwork";
import PublishPanel from "./PublishPanel";
import { loggedIn, mockApi, resetSession } from "@/test/api-mock";

const complete = { id: "w-1", slug: "blue", title: "Blue", year: 2024, medium: "Oil", status: "draft" };
const PUBLISH = "POST /api/v1/studio/artworks/w-1/publish";
const UNLIST = "POST /api/v1/studio/artworks/w-1/unlist";
const DELETE = "DELETE /api/v1/studio/artworks/w-1";

afterEach(resetSession);

describe("PublishPanel", () => {
  it("explains what is missing before the artist tries", () => {
    render(<PublishPanel artwork={{ ...complete, year: null, medium: "" }} imageCount={0} />);
    const items = screen.getByRole("list", { name: "Publish checklist" });
    expect(items).toHaveTextContent("A title (done)");
    expect(items).toHaveTextContent("At least one photo (missing)");
    expect(items).toHaveTextContent("The year it was made (missing)");
    expect(items).toHaveTextContent("The medium (missing)");
    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
  });

  it("publishes when the checklist is complete", async () => {
    loggedIn();
    mockApi({ [PUBLISH]: { body: { ...complete, status: "published" } } });
    const onChanged = vi.fn();
    const user = userEvent.setup();
    render(<PublishPanel artwork={complete} imageCount={1} onChanged={onChanged} />);
    await user.click(screen.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(expect.objectContaining({ status: "published" })));
  });

  it("shows the server's refusal if it disagrees", async () => {
    loggedIn();
    mockApi({ [PUBLISH]: { status: 409, body: { detail: "Artwork needs a title, year, and medium before it can be published." } } });
    const user = userEvent.setup();
    render(<PublishPanel artwork={complete} imageCount={1} />);
    await user.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("before it can be published");
  });

  it("asks to save first when there are unsaved changes", () => {
    render(<PublishPanel artwork={complete} imageCount={1} dirty />);
    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
    expect(screen.getByText("Save your changes before publishing.")).toBeInTheDocument();
  });

  it("offers unlist for a published work and republish for an unlisted one", async () => {
    loggedIn();
    mockApi({ [UNLIST]: { body: { ...complete, status: "unlisted" } } });
    const onChanged = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<PublishPanel artwork={{ ...complete, status: "published" }} imageCount={1} onChanged={onChanged} />);
    expect(screen.queryByRole("button", { name: "Publish" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View it" })).toHaveAttribute("href", "/artworks/blue");
    await user.click(screen.getByRole("button", { name: "Unlist" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(expect.objectContaining({ status: "unlisted" })));
    rerender(<PublishPanel artwork={{ ...complete, status: "unlisted" }} imageCount={1} />);
    expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled();
  });

  it.each(["reserved", "sold"])("has no visibility controls for a %s work", (status) => {
    render(<PublishPanel artwork={{ ...complete, status }} imageCount={1} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/can.t be changed here/)).toBeInTheDocument();
  });
});

describe("DeleteArtwork", () => {
  it("deletes only after confirmation", async () => {
    loggedIn();
    const api = mockApi({ [DELETE]: { status: 204 } });
    const onDeleted = vi.fn();
    const user = userEvent.setup();
    render(<DeleteArtwork artwork={complete} onDeleted={onDeleted} />);
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Delete “Blue”?");
    expect(screen.getByRole("button", { name: "Keep it" })).toHaveFocus();
    expect(api.calls(DELETE)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
  });

  it.each(["reserved", "sold"])("explains why a %s work cannot be deleted", (status) => {
    render(<DeleteArtwork artwork={{ ...complete, status }} />);
    const button = screen.getByRole("button", { name: "Delete" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(/can.t be deleted and its price can.t be changed/);
  });

  it("shows the 409 copy from the API", async () => {
    loggedIn();
    mockApi({ [DELETE]: { status: 409, body: { detail: "Reserved artworks cannot be deleted." } } });
    const user = userEvent.setup();
    render(<DeleteArtwork artwork={complete} />);
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Yes, delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Reserved artworks cannot be deleted.");
  });
});
