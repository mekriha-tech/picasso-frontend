import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ImageManager from "./ImageManager";
import { imageFile, loggedIn, mockApi, mockUploads, resetSession } from "@/test/api-mock";

const BASE = "/api/v1/studio/artworks/w-1/images";
const img = (id, sort_order, is_primary = false) => ({
  id,
  url: `https://cdn.example/${id}.webp`,
  preview_url: null,
  alt_text: null,
  sort_order,
  is_primary,
});

function Harness({ initial = [] }) {
  const [images, setImages] = useState(initial);
  return <ImageManager artworkId="w-1" title="Blue Hour" images={images} onChange={setImages} />;
}

const sources = () => screen.queryAllByRole("img").map((i) => i.getAttribute("src"));
const picker = () => screen.getByLabelText("Choose photos to upload");

beforeEach(loggedIn);
afterEach(resetSession);

describe("ImageManager uploads", () => {
  it("shows the limits and uploads several files", async () => {
    let n = 0;
    const server = [];
    const xhr = mockUploads(() => {
      const image = img(`i${++n}`, n - 1, n === 1);
      server.push(image);
      return { status: 201, body: { uploaded: [image], failed: [] }, progress: [0.5] };
    });
    mockApi({ [`GET ${BASE}`]: () => ({ body: server }) });
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByText(/JPEG, PNG or WebP, up to 15 MB/)).toBeInTheDocument();
    await user.upload(picker(), [imageFile("a.jpg"), imageFile("b.png", "image/png")]);
    await waitFor(() => expect(sources()).toHaveLength(2));
    expect(xhr.requests.map((r) => [r.method, r.url, r.file.name])).toEqual([
      ["POST", BASE, "a.jpg"],
      ["POST", BASE, "b.png"],
    ]);
    expect(screen.queryByRole("list", { name: "Uploads" })).not.toBeInTheDocument();
    expect(screen.getByText("Main photo")).toBeInTheDocument();
    expect(xhr.requests[0].form.has("files")).toBe(true);
    expect(xhr.requests[0].form.has("file")).toBe(false);
  });

  it("shows the reason when a 201 answer lists the file as failed", async () => {
    mockUploads(() => ({
      status: 201,
      body: { uploaded: [], failed: [{ index: 0, filename: "x.jpg", status: 502, detail: "Could not store the image." }] },
    }));
    mockApi({ [`GET ${BASE}`]: { body: [] } });
    const user = userEvent.setup();
    render(<Harness />);
    await user.upload(picker(), imageFile("x.jpg"));
    expect(await screen.findByText("Could not store the image.")).toBeInTheDocument();
  });

  it("keeps going when one file fails, showing that file's API copy, and can retry it", async () => {
    const server = [];
    let fail = true;
    mockUploads((req) => {
      if (req.file.name === "bad.jpg" && fail) {
        return { status: 422, body: { detail: "That file is not a valid JPEG, PNG or WebP image." } };
      }
      const image = img(req.file.name, server.length, server.length === 0);
      server.push(image);
      return { status: 201, body: { uploaded: [image], failed: [] } };
    });
    mockApi({ [`GET ${BASE}`]: () => ({ body: server }) });
    const user = userEvent.setup();
    render(<Harness />);
    await user.upload(picker(), [imageFile("one.jpg"), imageFile("bad.jpg"), imageFile("two.jpg")]);

    await waitFor(() => expect(sources()).toHaveLength(2));
    const uploads = screen.getByRole("list", { name: "Uploads" });
    expect(within(uploads).getByText("bad.jpg")).toBeInTheDocument();
    expect(within(uploads).getByText("That file is not a valid JPEG, PNG or WebP image.")).toBeInTheDocument();

    fail = false;
    await user.click(within(uploads).getByRole("button", { name: "Retry bad.jpg" }));
    await waitFor(() => expect(sources()).toHaveLength(3));
    expect(screen.queryByRole("list", { name: "Uploads" })).not.toBeInTheDocument();
  });

  it("rejects wrong types and oversized files locally without blocking the others", async () => {
    const server = [];
    const xhr = mockUploads((req) => {
      const image = img(req.file.name, 0, true);
      server.push(image);
      return { status: 201, body: { uploaded: [image], failed: [] } };
    });
    mockApi({ [`GET ${BASE}`]: () => ({ body: server }) });
    const user = userEvent.setup({ applyAccept: false });
    render(<Harness />);
    await user.upload(picker(), [
      imageFile("a.gif", "image/gif"),
      imageFile("big.jpg", "image/jpeg", 16 * 1024 * 1024),
      imageFile("ok.jpg"),
    ]);
    await waitFor(() => expect(sources()).toHaveLength(1));
    expect(xhr.requests).toHaveLength(1);
    expect(screen.getByText(/not a JPEG, PNG or WebP image/)).toBeInTheDocument();
    expect(screen.getByText(/maximum size is 15 MB/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dismiss a.gif" }));
    expect(screen.queryByText("a.gif")).not.toBeInTheDocument();
  });

  it("accepts dropped files and shows the image limit copy from a 409", async () => {
    mockUploads(() => ({ status: 409, body: { detail: "An artwork can have at most 12 images." } }));
    mockApi({ [`GET ${BASE}`]: { body: [] } });
    render(<Harness />);
    fireEvent.drop(screen.getByTestId("dropzone"), { dataTransfer: { files: [imageFile("x.jpg")] } });
    expect(await screen.findByText("An artwork can have at most 12 images.")).toBeInTheDocument();
  });
});

describe("ImageManager arranging", () => {
  const initial = [img("a", 0, true), img("b", 1), img("c", 2)];

  it("reorders, sending every image id once", async () => {
    const api = mockApi({
      [`PUT ${BASE}/order`]: (req) => ({
        body: req.body.image_ids.map((id, n) => img(id, n, id === "a")),
      }),
    });
    const user = userEvent.setup();
    render(<Harness initial={initial} />);
    expect(screen.getByRole("button", { name: "Move photo 1 earlier" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move photo 3 later" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Move photo 2 earlier" }));
    await waitFor(() => expect(sources()[0]).toContain("/b.webp"));
    expect(api.calls(`PUT ${BASE}/order`)[0].body).toEqual({ image_ids: ["b", "a", "c"] });
  });

  it("sets the main photo", async () => {
    const api = mockApi({
      [`POST ${BASE}/b/primary`]: { body: [img("a", 0), img("b", 1, true), img("c", 2)] },
    });
    const user = userEvent.setup();
    render(<Harness initial={initial} />);
    await user.click(screen.getByRole("button", { name: "Make photo 2 the main photo" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Make photo 2 the main photo" })).not.toBeInTheDocument(),
    );
    expect(api.calls(`POST ${BASE}/b/primary`)).toHaveLength(1);
  });

  it("deletes only after confirming", async () => {
    const api = mockApi({
      [`DELETE ${BASE}/b`]: { status: 204 },
      [`GET ${BASE}`]: { body: [img("a", 0, true), img("c", 1)] },
    });
    const user = userEvent.setup();
    render(<Harness initial={initial} />);
    await user.click(screen.getByRole("button", { name: "Delete photo 2" }));
    await user.click(screen.getByRole("button", { name: "Keep" }));
    expect(api.calls(`DELETE ${BASE}/b`)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Delete photo 2" }));
    await user.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(sources()).toHaveLength(2));
  });

  it("shows the API copy when the last photo of a published work cannot be deleted", async () => {
    mockApi({
      [`DELETE ${BASE}/a`]: {
        status: 409,
        body: { detail: "Artwork needs at least one image while it is published, reserved or sold." },
      },
    });
    const user = userEvent.setup();
    render(<Harness initial={[img("a", 0, true)]} />);
    await user.click(screen.getByRole("button", { name: "Delete photo 1" }));
    await user.click(screen.getByRole("button", { name: "Yes, delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("at least one image while it is published");
    expect(sources()).toHaveLength(1);
  });
});
