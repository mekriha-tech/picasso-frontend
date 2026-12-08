import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import GalleryWall from "./GalleryWall";

const work = (n, extra) => ({
  id: `w-${n}`,
  slug: `work-${n}`,
  title: `Work ${n}`,
  primary_image_url: `https://cdn.example/${n}.webp`,
  primary_preview_url: `https://cdn.example/${n}-800.webp`,
  ...extra,
});
const wall = () => screen.getByRole("region", { name: "Preview of the virtual gallery" });

describe("gallery wall", () => {
  it("hangs each painting once for readers, uncropped, from its preview, linked to its page", () => {
    // w-1 arrives twice, as it does when it is both featured and newest.
    render(<GalleryWall works={[work(1), work(2), work(1), work(3, { primary_preview_url: null })]} />);

    const images = within(wall()).getAllByRole("img");
    expect(images.map((i) => i.getAttribute("alt"))).toEqual(["Work 1", "Work 2", "Work 3"]);
    expect(images[0]).toHaveAttribute("src", "https://cdn.example/1-800.webp");
    expect(images[2]).toHaveAttribute("src", "https://cdn.example/3.webp");
    expect(images[0].className).toContain("object-contain");

    const links = within(wall()).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/artworks/work-1", "/artworks/work-2", "/artworks/work-3"]);
  });

  it("keeps the loop's copies out of the tab order", () => {
    const { container } = render(<GalleryWall works={[work(1), work(2), work(3)]} />);
    const links = [...container.querySelectorAll("a")];
    expect(links.length).toBeGreaterThan(3);
    expect(links.filter((a) => a.tabIndex !== -1)).toHaveLength(3);
  });

  it("can be paused and played", async () => {
    const user = userEvent.setup();
    render(<GalleryWall works={[work(1), work(2), work(3)]} />);
    expect(wall()).toHaveAttribute("data-paused", "false");
    await user.click(screen.getByRole("button", { name: "Pause slideshow" }));
    expect(wall()).toHaveAttribute("data-paused", "true");
    await user.click(screen.getByRole("button", { name: "Play slideshow" }));
    expect(wall()).toHaveAttribute("data-paused", "false");
  });

  it("hangs one or two paintings still, with no copies", () => {
    const { container } = render(<GalleryWall works={[work(1), work(2)]} />);
    expect(container.querySelector(".wall-track")).toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(2);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("takes down a painting whose image fails, and says so when none are left", () => {
    render(<GalleryWall works={[work(1)]} />);
    fireEvent.error(screen.getByRole("img", { name: "Work 1" }));
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("Paintings will hang here soon.")).toBeInTheDocument();
  });

  it("shows the placeholder only when no work has an image", () => {
    render(<GalleryWall works={[work(1, { primary_image_url: null, primary_preview_url: null })]} />);
    expect(screen.getByText("Paintings will hang here soon.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
