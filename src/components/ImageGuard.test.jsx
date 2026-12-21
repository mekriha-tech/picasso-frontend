import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ImageGuard from "./ImageGuard";

/* eslint-disable @next/next/no-img-element */

describe("ImageGuard", () => {
  it("cancels the right-click menu and dragging on any picture, but not on text", () => {
    const { container } = render(
      <div>
        <ImageGuard />
        <img src="/x.png" alt="plain" />
        <picture>
          <img src="/y.png" alt="in picture" />
        </picture>
        <p>words</p>
      </div>,
    );
    const q = (s) => container.querySelector(s);
    expect(fireEvent.contextMenu(q("img"))).toBe(false);
    expect(fireEvent.contextMenu(q("picture img"))).toBe(false);
    expect(fireEvent.dragStart(q("img"))).toBe(false);
    expect(fireEvent.contextMenu(q("p"))).toBe(true);
  });
});
