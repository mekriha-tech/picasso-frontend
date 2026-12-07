// Pure geometry for the artwork zoom viewer. A "view" is { scale, x, y }: CSS pixels per image
// pixel, and the offset of the image centre from the stage centre. `null` means "fit", so a
// fitted picture stays fitted when the window is resized.

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Never enlarge far past the real resolution: at most 2 device pixels per image pixel on a
// normal screen, and never less than 1 CSS pixel per image pixel on dense ones.
export function zoomLimits(image, stage, dpr = 1) {
  if (!image?.width || !image?.height || !stage?.width || !stage?.height) return null;
  const fit = Math.min(stage.width / image.width, stage.height / image.height, 1);
  return { fit, max: Math.max(fit, 1, 2 / (dpr || 1)), image, stage };
}

// Keeps the scale within limits and the picture from being dragged off the stage.
export function resolveView(view, limits) {
  const { fit, max, image, stage } = limits;
  if (!view) return { scale: fit, x: 0, y: 0 };
  const scale = clamp(view.scale, fit, max);
  const maxX = Math.max(0, (image.width * scale - stage.width) / 2);
  const maxY = Math.max(0, (image.height * scale - stage.height) / 2);
  // "+ 0" turns -0 into 0.
  return { scale, x: clamp(view.x, -maxX, maxX) + 0, y: clamp(view.y, -maxY, maxY) + 0 };
}

export const isZoomed = (view, limits) => resolveView(view, limits).scale > limits.fit * 1.001;

// Zoom by `factor`, keeping the image point under `point` (relative to the stage centre) still.
export function zoomAt(view, limits, factor, point = { x: 0, y: 0 }) {
  const from = resolveView(view, limits);
  const scale = clamp(from.scale * factor, limits.fit, limits.max);
  if (scale <= limits.fit * 1.001) return null;
  const k = scale / from.scale;
  return resolveView({ scale, x: point.x - (point.x - from.x) * k, y: point.y - (point.y - from.y) * k }, limits);
}

export function panBy(view, limits, dx, dy) {
  if (!isZoomed(view, limits)) return view;
  const from = resolveView(view, limits);
  return resolveView({ scale: from.scale, x: from.x + dx, y: from.y + dy }, limits);
}
