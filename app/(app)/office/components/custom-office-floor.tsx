'use client';

import Image from 'next/image';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';

import { FLOOR_IMAGE, isWholeFloor, panCrop, zoomCrop } from '../lib/floor-plan';
import { COURT_SCOREBOARDS } from '../lib/scoreboards';

import CustomAreaHotspots from './custom-area-hotspots';
import CustomCourtScoreboard from './custom-court-scoreboard';
import CustomOfficeCrowd from './custom-office-crowd';
import CustomWallTime from './custom-wall-time';

import type { ImageRect } from '../lib/floor-plan';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';

type CustomOfficeFloorProps = {
  crop: ImageRect;
  // Area changes glide; dragging and pinching follow the pointer at once.
  smooth: boolean;
  alt: string;
  viewId: string;
  onAreaSelect: (areaId: string) => void;
  onCropChange: (crop: ImageRect, smooth: boolean) => void;
};

// A mouse notch sends a big step (about 100 px), a trackpad pinch many small ones. A notch is capped and
// glides over GLIDE_MS; a pinch follows the fingers at once, like a drag.
const NOTCH_ZOOM_SPEED = 0.003;
const PINCH_ZOOM_SPEED = 0.01;
const PINCH_STEP_LIMIT = 50;
const NOTCH_STEP_LIMIT = 100;
const LINE_HEIGHT_PX = 16;
// The glide's time constant: about 99% of the way after 5 × this. Short enough to feel instant (Doherty).
const GLIDE_MS = 70;
const SETTLE_PX = 0.05;
// Tell the page where the map ended up once a gesture has paused this long, not on every frame.
const COMMIT_DELAY_MS = 150;
// A press that moves less than this is a click, not a drag.
const DRAG_THRESHOLD_PX = 4;

const ASPECT = FLOOR_IMAGE.width / FLOOR_IMAGE.height;

type Pointer = { x: number; y: number };

const midpoint = (a: Pointer, b: Pointer) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Pointer, b: Pointer) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// The frame is the whole window. A crop is the part of the floor that must be in view: it is fitted
// inside the frame and centred, and the rest of the window shows whatever of the floor lies around it.
// So the whole floor sits letterboxed, and any zoomed-in view fills the screen edge to edge.
type Frame = { width: number; height: number };

// Screen px per image px when the crop is fitted in the frame.
const fitScale = (crop: ImageRect, frame: Frame) => Math.min(frame.width / crop.width, frame.height / crop.height);

// The image point under a point of the frame (px from its top-left).
const toImage = (crop: ImageRect, frame: Frame, at: Pointer) => {
  const scale = fitScale(crop, frame);
  return {
    x: crop.x + crop.width / 2 + (at.x - frame.width / 2) / scale,
    y: crop.y + crop.height / 2 + (at.y - frame.height / 2) / scale,
  };
};

// The layer is laid out by CSS as the whole floor fitted in the frame (so the server render already
// looks right), and only ever moved with a transform from there: zooming never re-runs layout for the
// floor, the crowd or the container-sized parts on it. --map-zoom is how far the layer is scaled up, so
// parts sized in screen px (speech bubbles) can scale themselves back down.
const placeFor = (crop: ImageRect, frame: Frame) => {
  const base = fitScale({ x: 0, y: 0, width: FLOOR_IMAGE.width, height: FLOOR_IMAGE.height }, frame);
  const baseLeft = (frame.width - FLOOR_IMAGE.width * base) / 2;
  const baseTop = (frame.height - FLOOR_IMAGE.height * base) / 2;
  const scale = fitScale(crop, frame);
  const x = frame.width / 2 - scale * (crop.x + crop.width / 2) - baseLeft;
  const y = frame.height / 2 - scale * (crop.y + crop.height / 2) - baseTop;
  return { transform: `translate(${x}px, ${y}px) scale(${scale / base})`, zoom: scale / base };
};

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The map. Ctrl + wheel or a pinch zooms the map only (not the page); drag (one finger on touch) moves
// around once zoomed in. The + and − buttons live with the other map controls in custom-office-view.
// While a gesture runs, the map moves outside React (a frame loop writes the transform); the page hears
// about the new crop once the gesture settles. A crop from the page (area buttons, + and −, Escape)
// glides there through the same loop.
const CustomOfficeFloor = ({ crop, smooth, alt, viewId, onAreaSelect, onCropChange }: CustomOfficeFloorProps) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const onCropChangeRef = useRef(onCropChange);
  const onAreaSelectRef = useRef(onAreaSelect);
  const pointers = useRef(new Map<number, Pointer>());
  const dragged = useRef(0);
  // What is on screen, where it is heading, and what the page last knew.
  const shown = useRef(crop);
  const target = useRef(crop);
  const committed = useRef(crop);
  const glideFrame = useRef(0);
  const lastFrameAt = useRef(0);
  const commitTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    onCropChangeRef.current = onCropChange;
    onAreaSelectRef.current = onAreaSelect;
  });

  const frameBox = () => frameRef.current!.getBoundingClientRect();

  const paint = (next: ImageRect) => {
    shown.current = next;
    const { transform, zoom } = placeFor(next, frameBox());
    layerRef.current!.style.transform = transform;
    layerRef.current!.style.setProperty('--map-zoom', String(zoom));
  };

  const glide = (now: number) => {
    const elapsed = lastFrameAt.current ? clamp(now - lastFrameAt.current, 0, 64) : 16;
    lastFrameAt.current = now;
    const from = shown.current;
    const to = target.current;
    const k = 1 - Math.exp(-elapsed / GLIDE_MS);
    const next = {
      x: from.x + (to.x - from.x) * k,
      y: from.y + (to.y - from.y) * k,
      width: from.width + (to.width - from.width) * k,
      height: from.height + (to.height - from.height) * k,
    };
    const settled = Math.max(Math.abs(to.x - next.x), Math.abs(to.y - next.y), Math.abs(to.width - next.width)) < SETTLE_PX;
    paint(settled ? to : next);
    glideFrame.current = settled ? 0 : requestAnimationFrame(glide);
  };

  // Glide to a crop, or jump there (drags, pinches, reduced motion).
  const moveTo = (next: ImageRect, smoothly: boolean) => {
    target.current = next;
    if (!smoothly || prefersReducedMotion()) {
      cancelAnimationFrame(glideFrame.current);
      glideFrame.current = 0;
      paint(next);
      return;
    }
    if (!glideFrame.current) {
      lastFrameAt.current = 0;
      glideFrame.current = requestAnimationFrame(glide);
    }
  };

  const commitSoon = () => {
    clearTimeout(commitTimer.current);
    commitTimer.current = setTimeout(() => {
      committed.current = target.current;
      onCropChangeRef.current(target.current, false);
    }, COMMIT_DELAY_MS);
  };

  // A point of the frame from a screen point.
  const inFrame = (point: Pointer) => {
    const box = frameBox();
    return { at: { x: point.x - box.left, y: point.y - box.top }, frame: box };
  };

  // Zooms by factor from base, keeping the spot under the screen point where it is on screen now.
  // A glide between two such crops keeps the spot still too: crop centre and width move in step.
  const zoomAround = (base: ImageRect, factor: number, point: Pointer) => {
    const { at, frame } = inFrame(point);
    const spot = toImage(shown.current, frame, at);
    const sized = zoomCrop(base, factor);
    const scale = fitScale(sized, frame);
    const centre = { x: spot.x - (at.x - frame.width / 2) / scale, y: spot.y - (at.y - frame.height / 2) / scale };
    return panCrop({ ...sized, x: centre.x - sized.width / 2, y: centre.y - sized.height / 2 }, 0, 0);
  };

  // Moves the shown crop by a screen distance.
  const panBy = (base: ImageRect, dx: number, dy: number) => {
    const scale = fitScale(base, frameBox());
    return panCrop(base, dx / scale, dy / scale);
  };

  // A crop from the page. Its own echo of a gesture's commit is already on screen.
  useLayoutEffect(() => {
    if (crop === committed.current) return;
    committed.current = crop;
    clearTimeout(commitTimer.current);
    moveTo(crop, smooth);
    // moveTo only touches refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crop, smooth]);

  // The transform is in screen px, so it is redone when the window changes size.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => paint(shown.current));
    observer.observe(frameRef.current!);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(glideFrame.current);
      clearTimeout(commitTimer.current);
    };
    // paint only touches refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // React's wheel listener is passive, so it can't stop the browser zooming the whole page.
  useEffect(() => {
    const frame = frameRef.current!;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? LINE_HEIGHT_PX : event.deltaMode === 2 ? frame.clientHeight : 1;
      const delta = event.deltaY * unit;
      const point = { x: event.clientX, y: event.clientY };
      if (Math.abs(delta) < PINCH_STEP_LIMIT) {
        moveTo(zoomAround(shown.current, Math.exp(delta * PINCH_ZOOM_SPEED), point), false);
      } else {
        const step = clamp(delta, -NOTCH_STEP_LIMIT, NOTCH_STEP_LIMIT);
        moveTo(zoomAround(target.current, Math.exp(step * NOTCH_ZOOM_SPEED), point), true);
      }
      commitSoon();
    };
    frame.addEventListener('wheel', onWheel, { passive: false });
    return () => frame.removeEventListener('wheel', onWheel);
    // The handlers only touch refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPointerDown = (event: ReactPointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    dragged.current = 0;
  };

  const onPointerMove = (event: ReactPointerEvent) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    const others = [...pointers.current.entries()].filter(([id]) => id !== event.pointerId).map(([, p]) => p);
    pointers.current.set(event.pointerId, current);

    // Two fingers: pinch to zoom around them, and move them together to pan.
    if (others.length === 1) {
      const [other] = others;
      const before = midpoint(previous, other);
      const after = midpoint(current, other);
      const zoomed = zoomAround(shown.current, distance(previous, other) / Math.max(distance(current, other), 1), after);
      moveTo(panBy(zoomed, before.x - after.x, before.y - after.y), false);
      commitSoon();
      dragged.current = Infinity;
      return;
    }

    // One pointer: drag to pan, once zoomed in. On the whole floor one finger scrolls the page instead
    // (to the footer), so it never traps the page.
    if (isWholeFloor(target.current)) return;
    dragged.current += distance(previous, current);
    if (dragged.current < DRAG_THRESHOLD_PX) return;
    if (!frameRef.current!.hasPointerCapture(event.pointerId)) frameRef.current!.setPointerCapture(event.pointerId);
    moveTo(panBy(shown.current, previous.x - current.x, previous.y - current.y), false);
    commitSoon();
  };

  const onPointerEnd = (event: ReactPointerEvent) => {
    pointers.current.delete(event.pointerId);
  };

  // A drag that ends over an area must not also zoom into it.
  const onClickCapture = (event: ReactMouseEvent) => {
    if (dragged.current >= DRAG_THRESHOLD_PX) {
      event.stopPropagation();
      event.preventDefault();
    }
    dragged.current = 0;
  };

  const canPan = !isWholeFloor(crop);

  // The floor's contents don't change while the map moves, so a page render during a gesture skips them.
  const layerContent = useMemo(
    () => (
      <>
        <Image
          src={FLOOR_IMAGE.src}
          alt={alt}
          fill
          unoptimized
          priority
          draggable={false}
          sizes="100vw"
          className="[image-rendering:pixelated]"
        />
        <CustomAreaHotspots viewId={viewId} onAreaSelect={(id) => onAreaSelectRef.current(id)} />
        <CustomOfficeCrowd />
        <CustomWallTime />
        {COURT_SCOREBOARDS.map((court) => (
          <CustomCourtScoreboard key={court.id} court={court} />
        ))}
      </>
    ),
    [alt, viewId],
  );

  return (
    <div
      ref={frameRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClickCapture={onClickCapture}
      // Zoomed in, the map takes every touch (one finger drags); on the whole floor one finger scrolls the
      // page, and a pinch still reaches the map.
      className={`absolute inset-0 overflow-hidden select-none [container-type:size] ${canPan ? 'cursor-grab touch-none active:cursor-grabbing' : 'touch-pan-y'}`}
    >
      {/* The whole floor fitted in the window and centred, by CSS alone: the starting view. */}
      <div
        ref={layerRef}
        className="@container absolute aspect-[1913/1064] origin-top-left"
        style={{
          width: `min(100cqw, 100cqh * ${ASPECT})`,
          left: `calc((100cqw - min(100cqw, 100cqh * ${ASPECT})) / 2)`,
          top: `calc((100cqh - min(100cqw, 100cqh * ${ASPECT}) / ${ASPECT}) / 2)`,
        }}
      >
        {layerContent}
      </div>
    </div>
  );
};

export default CustomOfficeFloor;
