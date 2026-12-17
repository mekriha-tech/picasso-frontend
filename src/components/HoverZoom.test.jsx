import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HoverZoom from "./HoverZoom";

function setup({ hover = true, width = 1280 } = {}) {
  vi.stubGlobal("matchMedia", (query) => ({ matches: hover, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
  window.innerWidth = width;
  vi.stubGlobal("requestAnimationFrame", (fn) => (fn(), 1));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const view = render(
    <HoverZoom src="https://cdn.example/big.webp">
      <div data-testid="box">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="Blue" />
      </div>
    </HoverZoom>,
  );
  const img = view.container.querySelector("img");
  Object.defineProperty(img, "complete", { value: true });
  Object.defineProperty(img, "naturalWidth", { value: 2400 });
  // The picture is 600x400 at (100, 50); the wrapper is 800 wide, ending at x=900.
  img.getBoundingClientRect = () => ({ left: 100, top: 50, right: 700, bottom: 450, width: 600, height: 400 });
  view.container.firstChild.getBoundingClientRect = () => ({ left: 0, top: 0, right: 900, bottom: 500, width: 900, height: 500 });
  return { img, root: view.container.firstChild };
}

beforeEach(() => vi.useRealTimers());
afterEach(() => vi.unstubAllGlobals());

describe("HoverZoom", () => {
  it("shows a lens and a pane while the mouse is over the picture, and hides them on leaving", () => {
    const { root } = setup();
    fireEvent.pointerMove(root, { clientX: 400, clientY: 250, pointerType: "mouse" });
    const pane = screen.getByTestId("zoom-pane");
    expect(pane).toHaveAttribute("aria-hidden", "true");
    expect(pane.style.backgroundImage).toContain("https://cdn.example/big.webp");
    // 1280 - 900 - 48 = 332 of room: pane 332, lens a third of it.
    expect(pane.style.width).toBe("332px");
    expect(screen.getByTestId("zoom-lens")).toBeInTheDocument();
    fireEvent.pointerLeave(root);
    expect(screen.queryByTestId("zoom-pane")).not.toBeInTheDocument();
  });

  it("keeps the lens inside the picture", () => {
    const { root } = setup();
    fireEvent.pointerMove(root, { clientX: 101, clientY: 51, pointerType: "mouse" });
    const lens = screen.getByTestId("zoom-lens").firstChild;
    // Top-left corner of the picture: offset (100, 50) plus a clamped lens position of 0.
    expect(lens.style.left).toBe("100px");
    expect(lens.style.top).toBe("50px");
  });

  it("does nothing outside the picture, for touch, or on a narrow window", () => {
    const { root } = setup();
    fireEvent.pointerMove(root, { clientX: 20, clientY: 250, pointerType: "mouse" });
    expect(screen.queryByTestId("zoom-pane")).not.toBeInTheDocument();
    fireEvent.pointerMove(root, { clientX: 400, clientY: 250, pointerType: "touch" });
    expect(screen.queryByTestId("zoom-pane")).not.toBeInTheDocument();
  });

  it("renders only its children where there is no hover", () => {
    const { container } = render(<div />);
    container.remove();
    setup({ hover: false });
    expect(screen.getByTestId("box")).toBeInTheDocument();
    expect(document.querySelector("[data-testid=zoom-pane]")).toBeNull();
  });

  it("hides the pane when there is no room beside the picture", () => {
    const { root } = setup({ width: 1000 });
    act(() => {});
    fireEvent.pointerMove(root, { clientX: 400, clientY: 250, pointerType: "mouse" });
    expect(screen.queryByTestId("zoom-pane")).not.toBeInTheDocument();
  });
});
