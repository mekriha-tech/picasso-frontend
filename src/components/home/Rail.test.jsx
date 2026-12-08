import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Rail } from "./Rails";

describe("Rail", () => {
  // jsdom does no layout, so this guards the class that stops the page scrolling sideways.
  it("contains the absolutely positioned labels of its cards", () => {
    render(
      <Rail label="Artworks">
        <span className="sr-only">Add to wishlist</span>
      </Rail>,
    );
    expect(screen.getByRole("region", { name: "Artworks" })).toHaveClass("relative", "overflow-x-auto");
  });
});
