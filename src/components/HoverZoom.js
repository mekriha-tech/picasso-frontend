"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PROTECT_CLASS } from "@/lib/protect";
import { lensGeometry, paneSize } from "@/lib/zoom";

const ZOOM = 3; // about 3x
const GAP = 24; // between the picture column and the pane, and the page edge

// Mouse and pen only: touch has no hover, and uses the full-screen viewer.
const QUERY = "(hover: hover) and (pointer: fine) and (min-width: 768px)";
const supported = () => typeof window.matchMedia === "function";
const subscribe = (onChange) => {
  if (!supported()) return () => {};
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};
const canHover = () => supported() && window.matchMedia(QUERY).matches;

// Wraps the artwork picture. While a mouse is over it: a square lens follows the pointer, the rest
// of the picture is dimmed, and a magnified pane opens beside it, over the details column, showing
// what is inside the lens. The pane floats, so nothing moves. `src` is the same file the page
// shows (the largest we have); it is already loaded, so nothing more is fetched. The lens and pane
// are for the pointer only (aria-hidden): keyboard and touch users have the Zoom button.
export default function HoverZoom({ src, children }) {
  const enabled = useSyncExternalStore(subscribe, canHover, () => false);
  const rootRef = useRef(null);
  const frame = useRef(0);
  const [state, setState] = useState(null); // { geo, pane } while hovering

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function update(e) {
    const root = rootRef.current;
    const img = root?.querySelector("img");
    if (!img || !img.complete || !img.naturalWidth) return setState(null);
    const rect = img.getBoundingClientRect();
    const rootRect = root.getBoundingClientRect();
    const pane = paneSize({ room: window.innerWidth - rootRect.right - GAP * 2 });
    if (!pane || e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      return setState(null);
    }
    const geo = lensGeometry({
      pointer: { x: e.clientX - rect.left, y: e.clientY - rect.top },
      image: { width: rect.width, height: rect.height },
      lens: pane / ZOOM,
      zoom: ZOOM,
    });
    // Where the picture sits inside the wrapper, so the lens can be placed over it.
    setState({ geo, pane, offset: { x: rect.left - rootRect.left, y: rect.top - rootRect.top } });
  }

  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => update({ clientX, clientY }));
  };
  const onLeave = () => {
    cancelAnimationFrame(frame.current);
    setState(null);
  };

  if (!enabled) return children;
  return (
    <div ref={rootRef} className="relative" onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
      {state && (
        <>
          <div aria-hidden="true" data-testid="zoom-lens" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="absolute border border-white/90"
              style={{
                width: state.geo.size,
                height: state.geo.size,
                left: state.offset.x + state.geo.x,
                top: state.offset.y + state.geo.y,
                // The lens is a clear window: the shadow dims everything around it.
                boxShadow: "0 0 0 9999px rgba(0,0,0,0.28)",
              }}
            />
          </div>
          <div
            aria-hidden="true"
            data-testid="zoom-pane"
            className={`pointer-events-none absolute top-0 z-20 overflow-hidden border border-border bg-background shadow-xl ${PROTECT_CLASS}`}
            style={{
              left: `calc(100% + ${GAP}px)`,
              width: state.pane,
              height: state.pane,
              backgroundImage: `url("${src}")`,
              backgroundRepeat: "no-repeat",
              backgroundSize: `${state.geo.background.width}px ${state.geo.background.height}px`,
              backgroundPosition: `${state.geo.background.x}px ${state.geo.background.y}px`,
            }}
          />
        </>
      )}
    </div>
  );
}
