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
const images = () => within(wall()).getAllByRole("img");
const hrefs = () => within(wall()).getAllByRole("link").map((l) => l.getAttribute("href"));

describe("gallery wall", () => {
  it("leads with the two gallery views, described, linked in, and lazy after the first", () => {
    render(<GalleryWall works={[work(1)]} />);
    const [skylight, atrium] = images();
    expect(skylight.getAttribute("src")).toContain("gallery-skylight");
    expect(atrium.getAttribute("src")).toContain("gallery-atrium");
    expect(skylight.getAttribute("alt")).toMatch(/VR headsets/);
    expect(atrium.getAttribute("alt")).toMatch(/two-storey gallery/);
    expect(skylight).toHaveAttribute("loading", "eager");
    expect(atrium).toHaveAttribute("loading", "lazy");
    expect(hrefs()).toEqual(["/gallery", "/gallery", "/artworks/work-1"]);
    expect(within(wall()).getAllByText("Step inside")).not.toHaveLength(0);
  });

  it("follows them with each painting once, uncropped, from its preview", () => {
    // w-1 arrives twice, as it does when it is both featured and newest.
    render(<GalleryWall works={[work(1), work(2), work(1), work(3, { primary_preview_url: null })]} />);
    const paintings = images().slice(2);
    expect(paintings.map((i) => i.getAttribute("alt"))).toEqual(["Work 1", "Work 2", "Work 3"]);
    expect(paintings[0]).toHaveAttribute("src", "https://cdn.example/1-800.webp");
    expect(paintings[2]).toHaveAttribute("src", "https://cdn.example/3.webp");
    expect(paintings[0].className).toContain("object-contain");
    expect(hrefs().slice(2)).toEqual(["/artworks/work-1", "/artworks/work-2", "/artworks/work-3"]);
  });

  it("keeps the loop's copy out of the tab order", () => {
    const { container } = render(<GalleryWall works={[work(1)]} />);
    const links = [...container.querySelectorAll("a")];
    expect(links).toHaveLength(6);
    expect(links.filter((a) => a.tabIndex !== -1)).toHaveLength(3);
  });

  it("can be paused and played", async () => {
    const user = userEvent.setup();
    render(<GalleryWall works={[]} />);
    expect(wall()).toHaveAttribute("data-paused", "false");
    await user.click(screen.getByRole("button", { name: "Pause slideshow" }));
    expect(wall()).toHaveAttribute("data-paused", "true");
    await user.click(screen.getByRole("button", { name: "Play slideshow" }));
    expect(wall()).toHaveAttribute("data-paused", "false");
  });

  it("takes down a painting whose image fails and keeps the rest", () => {
    render(<GalleryWall works={[work(1), work(2)]} />);
    fireEvent.error(within(wall()).getByRole("img", { name: "Work 1" }));
    expect(within(wall()).queryByRole("img", { name: "Work 1" })).not.toBeInTheDocument();
    expect(within(wall()).getByRole("img", { name: "Work 2" })).toBeInTheDocument();
  });

  it("shows only the gallery views when no work has an image", () => {
    render(<GalleryWall works={[work(1, { primary_image_url: null, primary_preview_url: null })]} />);
    expect(images()).toHaveLength(2);
    expect(hrefs()).toEqual(["/gallery", "/gallery"]);
  });
});
