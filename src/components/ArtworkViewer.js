"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PROTECT_CLASS, protectProps } from "@/lib/protect";
import { isZoomed, panBy, resolveView, zoomAt, zoomLimits } from "@/lib/zoom";

const STEP = 1.4; // one button press or +/- key
const DOUBLE = 2.5; // double click / double tap from the fitted picture
const PAN = 80; // one arrow key press, in CSS pixels
const SWIPE = 60;

const control =
  "inline-flex h-11 min-w-11 items-center justify-center rounded-full bg-white/10 px-3 text-sm text-white hover:bg-white/20 aria-disabled:cursor-default aria-disabled:opacity-40";

// One photo on the stage. Mounted with key={src}, so loading state and zoom reset per photo.
function Stage({ src, alt, onSwipe, apiRef }) {
  const stageRef = useRef(null);
  const [image, setImage] = useState(null);
  const [stage, setStage] = useState(null);
  const [view, setView] = useState(null);
  const [failed, setFailed] = useState(false);
  const pointers = useRef(new Map());
  const gesture = useRef({ moved: 0, startX: 0, pinched: false, lastTap: null, touch: false });

  const limits = zoomLimits(image, stage, typeof window === "undefined" ? 1 : window.devicePixelRatio);
  const shown = limits ? resolveView(view, limits) : null;
  const zoomed = limits ? isZoomed(view, limits) : false;

  const measure = () => ({ width: stageRef.current.clientWidth, height: stageRef.current.clientHeight });

  useEffect(() => {
    const onResize = () => stageRef.current && setStage(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const fromCentre = (clientX, clientY) => {
    const rect = stageRef.current.getBoundingClientRect();
    return { x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 };
  };

  const zoom = (factor, point) => limits && setView((v) => zoomAt(v, limits, factor, point));
  const toggle = (point) => limits && setView((v) => (isZoomed(v, limits) ? null : zoomAt(v, limits, DOUBLE, point)));
  const pan = (dx, dy) => limits && setView((v) => panBy(v, limits, dx, dy));

  // The toolbar and keyboard live in the parent; hand it the current actions.
  useEffect(() => {
    apiRef.current = { zoom, pan, reset: () => setView(null), zoomed };
  });

  // React's onWheel is passive, so the page would scroll behind the viewer.
  useEffect(() => {
    const node = stageRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      apiRef.current?.zoom(Math.exp(-delta * 0.0015), fromCentre(e.clientX, e.clientY));
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [apiRef]);

  function onPointerDown(e) {
    if (e.button > 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    g.touch = e.pointerType === "touch";
    if (pointers.current.size === 1) Object.assign(g, { moved: 0, startX: e.clientX, pinched: false });
    else g.pinched = true;
  }

  function onPointerMove(e) {
    const previous = pointers.current.get(e.pointerId);
    if (!previous) return;
    const next = { x: e.clientX, y: e.clientY };
    if (pointers.current.size === 2) {
      const [other] = [...pointers.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      const middle = fromCentre((next.x + other.x) / 2, (next.y + other.y) / 2);
      if (before > 0) zoom(after / before, middle);
      pan((next.x - previous.x) / 2, (next.y - previous.y) / 2);
    } else {
      pan(next.x - previous.x, next.y - previous.y);
    }
    gesture.current.moved += Math.abs(next.x - previous.x) + Math.abs(next.y - previous.y);
    pointers.current.set(e.pointerId, next);
  }

  function onPointerUp(e) {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (pointers.current.size || g.pinched || e.type === "pointercancel" || e.pointerType !== "touch") return;
    const dx = e.clientX - g.startX;
    if (!zoomed && Math.abs(dx) > SWIPE) return onSwipe(dx < 0 ? 1 : -1);
    if (g.moved > 10) return;
    // Double tap: browsers do not all send dblclick for touch, so detect it here.
    const tap = { at: Date.now(), x: e.clientX, y: e.clientY };
    if (g.lastTap && tap.at - g.lastTap.at < 300 && Math.hypot(tap.x - g.lastTap.x, tap.y - g.lastTap.y) < 30) {
      g.lastTap = null;
      toggle(fromCentre(e.clientX, e.clientY));
    } else {
      g.lastTap = tap;
    }
  }

  return (
    <div
      ref={stageRef}
      data-testid="zoom-stage"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={(e) => !gesture.current.touch && toggle(fromCentre(e.clientX, e.clientY))}
      className={`relative min-h-0 flex-1 touch-none select-none overflow-hidden ${zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
    >
      {failed ? (
        <p role="alert" className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-white/80">
          This photo couldn&apos;t be loaded.
        </p>
      ) : (
        <>
          {!shown && (
            <p role="status" className="absolute inset-0 flex items-center justify-center text-sm text-white/70">
              Loading full image…
            </p>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            {...protectProps}
            onLoad={(e) => {
              setImage({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight });
              setStage(measure());
            }}
            onError={() => setFailed(true)}
            className={`absolute left-1/2 top-1/2 max-w-none ${PROTECT_CLASS}`}
            style={
              shown
                ? {
                    width: image.width * shown.scale,
                    height: image.height * shown.scale,
                    transform: `translate(-50%, -50%) translate(${shown.x}px, ${shown.y}px)`,
                  }
                : { opacity: 0 }
            }
          />
        </>
      )}
    </div>
  );
}

// Full-screen modal viewer. `images` is [{ url, alt }]; only the photo on show is requested.
export default function ArtworkViewer({ images, index, title, onIndexChange, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const apiRef = useRef(null);
  const current = images[index];
  const many = images.length > 1;

  const go = useCallback(
    (step) => many && onIndexChange((index + step + images.length) % images.length),
    [many, index, images.length, onIndexChange],
  );

  // Modal behaviour: focus inside, page not scrollable, focus returned on close.
  useEffect(() => {
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
      const api = apiRef.current;
      const arrows = { ArrowLeft: [PAN, 0], ArrowRight: [-PAN, 0], ArrowUp: [0, PAN], ArrowDown: [0, -PAN] };
      if (e.key === "Escape") onClose();
      else if (e.key === "+" || e.key === "=") api.zoom(STEP);
      else if (e.key === "-") api.zoom(1 / STEP);
      else if (e.key === "0") api.reset();
      else if (arrows[e.key]) {
        if (api.zoomed) api.pan(...arrows[e.key]);
        else if (e.key === "ArrowLeft") go(-1);
        else if (e.key === "ArrowRight") go(1);
      } else if (e.key === "Tab") {
        const focusable = [...dialogRef.current.querySelectorAll("button")];
        const at = focusable.indexOf(document.activeElement);
        const to = at === -1 ? 0 : (at + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
        focusable[to].focus();
      } else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${title}, full screen viewer`}
      className="fixed inset-0 z-50 flex flex-col bg-neutral-950"
    >
      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <p className="min-w-0 truncate text-sm text-white/80">{title}</p>
        <button ref={closeRef} type="button" onClick={onClose} className={control}>
          Close
        </button>
      </div>

      <Stage key={current.url} src={current.url} alt={current.alt} onSwipe={go} apiRef={apiRef} />

      <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {many && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={control}>
              ‹
            </button>
            <p aria-live="polite" className="min-w-14 text-center text-sm text-white/80">
              <span className="sr-only">Photo </span>
              {index + 1} of {images.length}
            </p>
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className={control}>
              ›
            </button>
            <span aria-hidden="true" className="mx-1 h-6 w-px bg-white/20" />
          </>
        )}
        <button type="button" onClick={() => apiRef.current.zoom(1 / STEP)} aria-label="Zoom out" className={control}>
          −
        </button>
        <button type="button" onClick={() => apiRef.current.zoom(STEP)} aria-label="Zoom in" className={control}>
          +
        </button>
        <button type="button" onClick={() => apiRef.current.reset()} aria-label="Fit to screen" className={control}>
          Fit
        </button>
      </div>
    </div>,
    document.body,
  );
}
