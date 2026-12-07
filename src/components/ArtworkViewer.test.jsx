import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ArtworkViewer from "./ArtworkViewer";

const PHOTOS = [
  { url: "https://cdn.example/a.webp", alt: "Front" },
  { url: "https://cdn.example/b.webp", alt: "Detail" },
];

// jsdom has no layout: give the stage 600 x 600.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
});

function Harness({ images = PHOTOS }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open && (
        <ArtworkViewer images={images} index={index} title="Blue" onIndexChange={setIndex} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function load(alt, width = 2400, height = 1600) {
  const img = screen.getByAltText(alt);
  Object.defineProperty(img, "naturalWidth", { configurable: true, value: width });
  Object.defineProperty(img, "naturalHeight", { configurable: true, value: height });
  fireEvent.load(img);
  return img;
}

const width = (img) => parseFloat(img.style.width);
const stage = () => screen.getByTestId("zoom-stage");
const press = (name) => screen.getByRole("button", { name });

async function openViewer(props) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  await user.click(press("Open"));
  return user;
}

describe("ArtworkViewer", () => {
  it("is a modal dialog that requests only the photo on show", async () => {
    await openViewer();
    expect(screen.getByRole("dialog", { name: "Blue, full screen viewer" })).toHaveAttribute("aria-modal", "true");
    expect(press("Close")).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
    expect(screen.getByRole("status")).toHaveTextContent("Loading full image");
    expect(screen.queryByAltText("Detail")).not.toBeInTheDocument();
  });

  it("zooms with the buttons within the limits and fits again", async () => {
    const user = await openViewer();
    const img = load("Front");
    expect(width(img)).toBe(600);
    await user.click(press("Zoom in"));
    expect(width(img)).toBeCloseTo(840);
    for (let i = 0; i < 12; i++) await user.click(press("Zoom in"));
    expect(width(img)).toBe(4800); // 2x the real pixels, no further
    await user.click(press("Zoom out"));
    expect(width(img)).toBeLessThan(4800);
    await user.click(press("Fit to screen"));
    expect(width(img)).toBe(600);
  });

  it("zooms with the wheel and double click, and pans by dragging", async () => {
    await openViewer();
    const img = load("Front");
    fireEvent.wheel(stage(), { deltaY: -400, clientX: 0, clientY: 0 });
    expect(width(img)).toBeGreaterThan(600);

    fireEvent.doubleClick(stage(), { clientX: 0, clientY: 0 });
    expect(width(img)).toBe(600);
    fireEvent.doubleClick(stage(), { clientX: 0, clientY: 0 });
    expect(width(img)).toBe(1500);

    const before = img.style.transform;
    fireEvent.pointerDown(stage(), { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(stage(), { pointerId: 1, clientX: 140, clientY: 100 });
    fireEvent.pointerUp(stage(), { pointerId: 1, clientX: 140, clientY: 100 });
    expect(img.style.transform).not.toBe(before);
  });

  it("zooms with a pinch", async () => {
    await openViewer();
    const img = load("Front");
    const touch = { pointerType: "touch", button: 0, clientY: 0 };
    fireEvent.pointerDown(stage(), { ...touch, pointerId: 1, clientX: -50 });
    fireEvent.pointerDown(stage(), { ...touch, pointerId: 2, clientX: 50 });
    fireEvent.pointerMove(stage(), { ...touch, pointerId: 2, clientX: 150 });
    expect(width(img)).toBeCloseTo(1200);
  });

  it("uses arrow keys to change photo when fitted and to pan when zoomed", async () => {
    const user = await openViewer();
    load("Front");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByAltText("Detail")).toBeInTheDocument();
    expect(screen.getByText(/2 of 2/)).toBeInTheDocument();

    const img = load("Detail");
    await user.keyboard("++++");
    const before = img.style.transform;
    await user.keyboard("{ArrowRight}");
    expect(img.style.transform).not.toBe(before);
    expect(screen.getByAltText("Detail")).toBeInTheDocument();

    await user.keyboard("0");
    expect(width(img)).toBe(600);
    await user.keyboard("{ArrowRight}");
    expect(screen.getByAltText("Front")).toBeInTheDocument();
  });

  it("changes photo with the buttons and a touch swipe", async () => {
    const user = await openViewer();
    load("Front");
    await user.click(press("Previous photo"));
    load("Detail");
    const touch = { pointerType: "touch", button: 0, clientY: 0, pointerId: 1 };
    fireEvent.pointerDown(stage(), { ...touch, clientX: 200 });
    fireEvent.pointerUp(stage(), { ...touch, clientX: 80 });
    expect(screen.getByAltText("Front")).toBeInTheDocument();
  });

  it("keeps Tab inside, closes on Escape and gives focus back", async () => {
    const user = await openViewer();
    for (let i = 0; i < 10; i++) {
      await user.tab();
      expect(screen.getByRole("dialog")).toContainElement(document.activeElement);
    }
    await user.tab({ shift: true });
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(press("Open")).toHaveFocus();
    expect(document.body.style.overflow).toBe("");
  });

  it("hides photo controls for a single photo and reports a failed load", async () => {
    await openViewer({ images: [PHOTOS[0]] });
    expect(screen.queryByRole("button", { name: "Next photo" })).not.toBeInTheDocument();
    fireEvent.error(screen.getByAltText("Front"));
    expect(screen.getByRole("alert")).toHaveTextContent("couldn't be loaded");
  });
});
