'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';

import { FLOOR_IMAGE, cropLayout, isWholeFloor, panCrop, zoomCrop } from '../_lib/floor-plan';
import { COURT_SCOREBOARDS } from '../_lib/scoreboards';

import CustomAreaHotspots from './custom-area-hotspots';
import CustomCourtScoreboard from './custom-court-scoreboard';
import CustomOfficeCrowd from './custom-office-crowd';
import CustomWallTime from './custom-wall-time';

import type { ImageRect } from '../_lib/floor-plan';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';

type CustomOfficeFloorProps = {
  crop: ImageRect;
  // Area changes glide; zooming and dragging follow the pointer at once.
  smooth: boolean;
  alt: string;
  viewId: string;
  onAreaSelect: (areaId: string) => void;
  onCropChange: (crop: ImageRect, smooth: boolean) => void;
};

const WHEEL_ZOOM_SPEED = 0.01;
// A press that moves less than this is a click, not a drag.
const DRAG_THRESHOLD_PX = 4;

type Pointer = { x: number; y: number };

const midpoint = (a: Pointer, b: Pointer) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Pointer, b: Pointer) => Math.hypot(a.x - b.x, a.y - b.y);

// The map. Ctrl + wheel or a pinch zooms the map only (not the page); drag to move around once zoomed
// in. The + and − buttons live with the other map controls in custom-office-view.
const CustomOfficeFloor = ({ crop, smooth, alt, viewId, onAreaSelect, onCropChange }: CustomOfficeFloorProps) => {
  const layout = cropLayout(crop);
  const frameRef = useRef<HTMLDivElement>(null);
  const cropRef = useRef(crop);
  const onCropChangeRef = useRef(onCropChange);
  const pointers = useRef(new Map<number, Pointer>());
  const dragged = useRef(0);

  useEffect(() => {
    cropRef.current = crop;
    onCropChangeRef.current = onCropChange;
  });

  // Fractions of the frame under a screen point, and screen px → image px.
  const measure = (point: Pointer) => {
    const rect = frameRef.current!.getBoundingClientRect();
    return {
      fx: (point.x - rect.left) / rect.width,
      fy: (point.y - rect.top) / rect.height,
      imagePxPerScreenPx: cropRef.current.width / rect.width,
    };
  };

  // React's wheel listener is passive, so it can't stop the browser zooming the whole page.
  useEffect(() => {
    const frame = frameRef.current!;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const rect = frame.getBoundingClientRect();
      const fx = (event.clientX - rect.left) / rect.width;
      const fy = (event.clientY - rect.top) / rect.height;
      onCropChangeRef.current(zoomCrop(cropRef.current, Math.exp(event.deltaY * WHEEL_ZOOM_SPEED), fx, fy), false);
    };
    frame.addEventListener('wheel', onWheel, { passive: false });
    return () => frame.removeEventListener('wheel', onWheel);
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
      const { fx, fy, imagePxPerScreenPx } = measure(after);
      const zoomed = zoomCrop(cropRef.current, distance(previous, other) / Math.max(distance(current, other), 1), fx, fy);
      onCropChangeRef.current(
        panCrop(zoomed, (before.x - after.x) * imagePxPerScreenPx, (before.y - after.y) * imagePxPerScreenPx),
        false,
      );
      dragged.current = Infinity;
      return;
    }

    // One pointer: drag to pan. Touch keeps scrolling the page instead, so one finger never traps it.
    if (event.pointerType === 'touch' || isWholeFloor(cropRef.current)) return;
    dragged.current += distance(previous, current);
    if (dragged.current < DRAG_THRESHOLD_PX) return;
    if (!frameRef.current!.hasPointerCapture(event.pointerId)) frameRef.current!.setPointerCapture(event.pointerId);
    const { imagePxPerScreenPx } = measure(current);
    onCropChangeRef.current(
      panCrop(cropRef.current, (previous.x - current.x) * imagePxPerScreenPx, (previous.y - current.y) * imagePxPerScreenPx),
      false,
    );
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

  return (
    <div className="relative">
      <div
        ref={frameRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
        className={`relative aspect-[1913/1064] w-full touch-pan-x touch-pan-y overflow-hidden select-none ${canPan ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        <div
          className={`@container absolute aspect-[1913/1064] ${smooth ? 'transition-[width,left,top] duration-300 ease-out motion-reduce:transition-none' : ''}`}
          style={{
            width: `${layout.widthPercent}%`,
            left: `${layout.leftPercent}%`,
            top: `${layout.topPercent}%`,
          }}
        >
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
          <CustomAreaHotspots viewId={viewId} onAreaSelect={onAreaSelect} />
          <CustomOfficeCrowd />
          <CustomWallTime />
          {COURT_SCOREBOARDS.map((court) => (
            <CustomCourtScoreboard key={court.id} court={court} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default CustomOfficeFloor;
