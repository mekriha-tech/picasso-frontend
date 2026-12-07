import { describe, expect, it } from "vitest";
import { isZoomed, panBy, resolveView, zoomAt, zoomLimits } from "./zoom";

const image = { width: 2400, height: 1600 };
const stage = { width: 600, height: 600 };

describe("zoomLimits", () => {
  it("fits the whole picture and allows 2x its pixels on a normal screen, 1x on a dense one", () => {
    expect(zoomLimits(image, stage, 1)).toMatchObject({ fit: 0.25, max: 2 });
    expect(zoomLimits(image, stage, 2)).toMatchObject({ fit: 0.25, max: 1 });
    expect(zoomLimits(image, stage, 3)).toMatchObject({ fit: 0.25, max: 1 });
  });

  it("does not enlarge a small picture when fitting", () => {
    expect(zoomLimits({ width: 300, height: 200 }, stage, 1)).toMatchObject({ fit: 1, max: 2 });
  });

  it("is null until both sizes are known", () => {
    expect(zoomLimits(null, stage)).toBeNull();
    expect(zoomLimits(image, { width: 0, height: 0 })).toBeNull();
  });
});

describe("zoom and pan", () => {
  const limits = zoomLimits(image, stage, 1);

  it("keeps the point under the cursor still", () => {
    const view = zoomAt(null, limits, 4, { x: 100, y: 50 });
    expect(view).toEqual({ scale: 1, x: -300, y: -150 });
  });

  it("clamps to the maximum and returns to fit (null) at the minimum", () => {
    expect(zoomAt(null, limits, 100).scale).toBe(2);
    expect(zoomAt(zoomAt(null, limits, 4), limits, 0.01)).toBeNull();
  });

  it("stops panning at the picture's edges, and not at all when fitted", () => {
    const view = zoomAt(null, limits, 4);
    expect(panBy(view, limits, 5000, -5000)).toEqual({ scale: 1, x: 900, y: -500 });
    expect(panBy(null, limits, 50, 50)).toBeNull();
    expect(isZoomed(null, limits)).toBe(false);
  });

  it("re-clamps a view after the stage grows", () => {
    const view = panBy(zoomAt(null, limits, 4), limits, 900, 0);
    expect(resolveView(view, zoomLimits(image, { width: 2400, height: 1600 }, 1))).toEqual({ scale: 1, x: 0, y: 0 });
  });
});
