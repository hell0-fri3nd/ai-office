'use client';

import { useEffect, useRef } from 'react';

import { AVATAR_IDS, SPRITE_SCALE, avatarSheet } from '../_lib/avatars';
import { FLOOR_IMAGE, imagePxToFloor, projectRaisedToImagePx } from '../_lib/floor-plan';
import { DOORS, DOOR_TRAVEL_MS, doorShape, isSomeoneAt } from '../_lib/office-doors';
import { isSeated, liftOf, spriteCell, startCrowd, stepCrowd } from '../_lib/office-life';
import { SEAT_OCCLUDERS } from '../_lib/office-seats';
import { PUFF_COUNT, smokingPose } from '../_lib/office-smoking';
import { WALL_PIECES, wallOutline } from '../_lib/office-walls';

import type { AvatarId } from '../_lib/avatars';
import type { Door } from '../_lib/office-doors';
import type { WallPiece } from '../_lib/office-walls';
import type { FloorPoint } from '../_lib/floor-plan';
import type { Walker } from '../_lib/office-life';

const FRAME_PX = 32;
const SHEET_COLUMNS = 4;
const SHEET_ROWS = 6;
// The feet sit this far down the frame.
const FEET_AT = 30 / FRAME_PX;

const SPRITE_WIDTH_PERCENT = ((FRAME_PX * SPRITE_SCALE) / FLOOR_IMAGE.width) * 100;

// Chair backs, armchairs and desk edges cut from the floor, drawn over the people sitting behind them.
const OCCLUDER_SRC = '/assets/objects/seat-occluders.png?v=6';

// A blocky oval, so the shadow keeps the pixel look instead of a smooth blur.
const PIXEL_OVAL = 'polygon(20% 0, 80% 0, 100% 35%, 100% 65%, 80% 100%, 20% 100%, 0 65%, 0 35%)';

type Sprite = { body: HTMLSpanElement; frame: HTMLSpanElement; shadow: HTMLSpanElement };

// The cigarette and its smoke, shown only on a smoke break.
type SmokeParts = { cigarette?: HTMLSpanElement; puffs: (HTMLSpanElement | undefined)[] };

const framePercent = (px: number) => `${(px / FRAME_PX) * 100}%`;

const drawSmoke = ({ cigarette, puffs }: SmokeParts, walker: Walker, now: number, isReducedMotion: boolean) => {
  const pose = smokingPose(walker, now, isReducedMotion);
  if (cigarette) {
    cigarette.style.visibility = pose ? 'inherit' : 'hidden';
    if (pose) {
      cigarette.style.left = framePercent(pose.cigarette.x);
      cigarette.style.top = framePercent(pose.cigarette.y);
    }
  }
  puffs.forEach((puff, i) => {
    const shape = pose?.puffs[i];
    if (!puff) return;
    puff.style.visibility = shape ? 'inherit' : 'hidden';
    if (!shape) return;
    puff.style.left = framePercent(shape.x);
    puff.style.top = framePercent(shape.y);
    puff.style.width = framePercent(shape.size);
    puff.style.height = framePercent(shape.size);
    puff.style.opacity = String(shape.opacity);
  });
};

type DoorParts = { left: SVGPolygonElement; right: SVGPolygonElement; leftHandle: SVGLineElement; rightHandle: SVGLineElement };

// Frosted glass on a pale frame, matching the glass walls drawn on the floor.
const GLASS = { fill: 'rgba(214, 232, 240, 0.42)', frame: '#a9b5be', handle: '#6f7c86', track: '#8e9aa3' } as const;

const sheetPercent = (index: number, count: number) => `${(index / (count - 1)) * 100}%`;

// Things further back on the floor are drawn first.
const depthOf = ({ x, y }: FloorPoint) => String(Math.round((x + y) * 10));

const share = (part: number, whole: number) => `${(part / whole) * 100}%`;

const drawWalker = ({ body, frame, shadow }: Sprite, walker: Walker, now: number, isReducedMotion: boolean) => {
  const { x, y } = projectRaisedToImagePx(walker.position, liftOf(walker));
  body.style.left = share(x, FLOOR_IMAGE.width);
  body.style.top = share(y, FLOOR_IMAGE.height);
  body.style.zIndex = depthOf(walker.position);
  body.style.visibility = 'visible';
  shadow.style.visibility = isSeated(walker) ? 'hidden' : 'inherit';
  const { column, row } = spriteCell(walker, now, isReducedMotion);
  frame.style.backgroundPosition = `${sheetPercent(column, SHEET_COLUMNS)} ${sheetPercent(row, SHEET_ROWS)}`;
};

// Glass cut from the floor art goes back over the crowd this see-through: where nobody is behind it,
// it matches the art exactly; over someone behind it, they show through the glass instead of over it.
const ART_GLASS_OPACITY = 0.35;

// The office's glass front, which the art doesn't have: drawn to match the art's glass walls.
const NEW_GLASS = { pane: 'rgba(205, 224, 234, 0.2)', band: 'rgba(232, 238, 242, 0.55)', post: '#9fa9b1', rail: '#c4ccd2' } as const;

const toPoints = (points: FloorPoint[]) => points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

// A piece of glass wall from the art: the floor image, clipped to the wall's outline.
const ArtGlass = ({ piece }: { piece: WallPiece }) => {
  const outline = wallOutline(piece);
  const left = Math.min(...outline.map((p) => p.x));
  const top = Math.min(...outline.map((p) => p.y));
  const width = Math.max(...outline.map((p) => p.x)) - left;
  const height = Math.max(...outline.map((p) => p.y)) - top;
  const clip = outline.map(({ x, y }) => `${share(x - left, width)} ${share(y - top, height)}`).join(', ');
  return (
    <span
      className="absolute [image-rendering:pixelated]"
      style={{
        left: share(left, FLOOR_IMAGE.width),
        top: share(top, FLOOR_IMAGE.height),
        width: share(width, FLOOR_IMAGE.width),
        height: share(height, FLOOR_IMAGE.height),
        zIndex: depthOf(piece.depthAt),
        opacity: ART_GLASS_OPACITY,
        clipPath: `polygon(${clip})`,
        backgroundImage: `url(${FLOOR_IMAGE.src})`,
        backgroundSize: `${(FLOOR_IMAGE.width / width) * 100}% ${(FLOOR_IMAGE.height / height) * 100}%`,
        backgroundPosition: `${share(left, FLOOR_IMAGE.width - width)} ${share(top, FLOOR_IMAGE.height - height)}`,
      }}
    />
  );
};

// A piece of the office's new glass front: a pane, two frosted bands, the top rail and its posts.
const DrawnGlass = ({ piece }: { piece: WallPiece }) => {
  const post = wallOutline({ ...piece, to: piece.from });
  const rail = wallOutline(piece, piece.heightM - 0.06, piece.heightM);
  return (
    <svg
      className="absolute inset-0 size-full"
      viewBox={`0 0 ${FLOOR_IMAGE.width} ${FLOOR_IMAGE.height}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      style={{ zIndex: depthOf(piece.depthAt) }}
    >
      <polygon points={toPoints(wallOutline(piece))} fill={NEW_GLASS.pane} />
      <polygon points={toPoints(wallOutline(piece, 0.85, 1.0))} fill={NEW_GLASS.band} />
      <polygon points={toPoints(wallOutline(piece, 1.1, 1.25))} fill={NEW_GLASS.band} />
      <polygon points={toPoints(rail)} fill={NEW_GLASS.rail} />
      {piece.hasPost && <line x1={post[0].x} y1={post[0].y} x2={post[3].x} y2={post[3].y} stroke={NEW_GLASS.post} strokeWidth={2} />}
    </svg>
  );
};

const drawDoor = ({ left, right, leftHandle, rightHandle }: DoorParts, door: Door, open: number) => {
  const shape = doorShape(door, open);
  left.setAttribute('points', shape.left);
  right.setAttribute('points', shape.right);
  Object.entries(shape.leftHandle).forEach(([key, value]) => leftHandle.setAttribute(key, String(value)));
  Object.entries(shape.rightHandle).forEach(([key, value]) => rightHandle.setAttribute(key, String(value)));
};

// The team moving around the office. Decorative: people come and go too fast to read out, so the
// layer is hidden from screen readers and lets clicks through to the map.
// The walk frame is set here rather than by a CSS timer: it follows the distance walked, so the
// feet keep pace with the floor instead of sliding.
const CustomOfficeCrowd = () => {
  const sprites = useRef(new Map<AvatarId, Partial<Sprite>>());
  const doors = useRef(new Map<string, Partial<DoorParts>>());
  const smoke = useRef(new Map<AvatarId, SmokeParts>());

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const crowd = startCrowd(performance.now());
    let last = performance.now();
    let tickId = 0;
    const openness = new Map(DOORS.map((door) => [door.id, 0]));

    const tick = (now: number) => {
      const elapsed = Math.min(now - last, 250);
      last = now;
      stepCrowd(crowd, now, elapsed, motion.matches);
      crowd.forEach((walker) => {
        const { body, frame, shadow } = sprites.current.get(walker.id) ?? {};
        if (body && frame && shadow) drawWalker({ body, frame, shadow }, walker, now, motion.matches);
        const parts = smoke.current.get(walker.id);
        if (parts) drawSmoke(parts, walker, now, motion.matches);
      });
      // Doors slide open as someone nears and shut behind them; with reduced motion they just switch.
      DOORS.forEach((door) => {
        const target = isSomeoneAt(door, crowd) ? 1 : 0;
        const current = openness.get(door.id) ?? 0;
        const step = motion.matches ? 1 : elapsed / DOOR_TRAVEL_MS;
        const open = current < target ? Math.min(target, current + step) : Math.max(target, current - step);
        openness.set(door.id, open);
        const { left, right, leftHandle, rightHandle } = doors.current.get(door.id) ?? {};
        if (left && right && leftHandle && rightHandle) drawDoor({ left, right, leftHandle, rightHandle }, door, open);
      });
      tickId = requestAnimationFrame(tick);
    };

    tickId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(tickId);
  }, []);

  const keep = (id: AvatarId, part: keyof Sprite) => (element: HTMLSpanElement | null) => {
    const sprite = sprites.current.get(id) ?? {};
    sprite[part] = element ?? undefined;
    sprites.current.set(id, sprite);
  };

  const keepSmoke = (id: AvatarId, part: 'cigarette' | number) => (element: HTMLSpanElement | null) => {
    const parts = smoke.current.get(id) ?? { puffs: [] };
    if (part === 'cigarette') parts.cigarette = element ?? undefined;
    else parts.puffs[part] = element ?? undefined;
    smoke.current.set(id, parts);
  };

  const keepDoor = <K extends keyof DoorParts>(id: string, part: K) => (element: DoorParts[K] | null) => {
    const parts = doors.current.get(id) ?? {};
    if (element) parts[part] = element;
    else delete parts[part];
    doors.current.set(id, parts);
  };

  return (
    // isolate: the depth order inside the crowd stays inside it, so people never rise above the map controls.
    <div aria-hidden className="pointer-events-none absolute inset-0 isolate">
      {WALL_PIECES.map((piece) => (piece.isDrawn ? <DrawnGlass key={piece.id} piece={piece} /> : <ArtGlass key={piece.id} piece={piece} />))}
      {DOORS.map((door) => {
        const shut = doorShape(door, 0);
        return (
          <svg
            key={door.id}
            className="absolute inset-0 size-full"
            viewBox={`0 0 ${FLOOR_IMAGE.width} ${FLOOR_IMAGE.height}`}
            preserveAspectRatio="none"
            shapeRendering="crispEdges"
            style={{ zIndex: depthOf(door.at) }}
          >
            <polygon points={shut.track} fill={GLASS.track} />
            <polygon ref={keepDoor(door.id, 'left')} points={shut.left} fill={GLASS.fill} stroke={GLASS.frame} strokeWidth={1.2} />
            <polygon ref={keepDoor(door.id, 'right')} points={shut.right} fill={GLASS.fill} stroke={GLASS.frame} strokeWidth={1.2} />
            <line ref={keepDoor(door.id, 'leftHandle')} {...shut.leftHandle} stroke={GLASS.handle} strokeWidth={1.6} />
            <line ref={keepDoor(door.id, 'rightHandle')} {...shut.rightHandle} stroke={GLASS.handle} strokeWidth={1.6} />
          </svg>
        );
      })}
      {AVATAR_IDS.map((id) => (
        <span
          key={id}
          ref={keep(id, 'body')}
          className="invisible absolute aspect-square"
          style={{ width: `${SPRITE_WIDTH_PERCENT}%`, transform: `translate(-50%, -${FEET_AT * 100}%)` }}
        >
          <span
            ref={keep(id, 'shadow')}
            className="absolute left-1/2 h-[12%] w-[56%] -translate-x-1/2 -translate-y-1/2 bg-black/35"
            style={{ top: `${FEET_AT * 100}%`, clipPath: PIXEL_OVAL }}
          />
          <span
            ref={keep(id, 'frame')}
            className="absolute inset-0 [image-rendering:pixelated]"
            style={{ backgroundImage: `url(${avatarSheet(id).src})`, backgroundSize: `${SHEET_COLUMNS * 100}% ${SHEET_ROWS * 100}%` }}
          />
          {/* A lit cigarette: 3 px of paper and an ember tip. */}
          <span
            ref={keepSmoke(id, 'cigarette')}
            className="invisible absolute"
            style={{ width: framePercent(4), height: framePercent(1), background: 'linear-gradient(to right, #f2f0ea 75%, #ff7a2f 75%)' }}
          />
          {Array.from({ length: PUFF_COUNT }, (_, i) => (
            <span key={i} ref={keepSmoke(id, i)} className="invisible absolute bg-[#eef1f3] outline outline-1 outline-[#b9c1c7]/40" />
          ))}
        </span>
      ))}
      {SEAT_OCCLUDERS.map(({ box, depth }) => (
        <span
          key={`${box.x}-${box.y}`}
          className="absolute [image-rendering:pixelated]"
          style={{
            left: share(box.x, FLOOR_IMAGE.width),
            top: share(box.y, FLOOR_IMAGE.height),
            width: share(box.width, FLOOR_IMAGE.width),
            height: share(box.height, FLOOR_IMAGE.height),
            zIndex: depthOf(imagePxToFloor(depth)),
            backgroundImage: `url(${OCCLUDER_SRC})`,
            backgroundSize: `${(FLOOR_IMAGE.width / box.width) * 100}% ${(FLOOR_IMAGE.height / box.height) * 100}%`,
            backgroundPosition: `${share(box.x, FLOOR_IMAGE.width - box.width)} ${share(box.y, FLOOR_IMAGE.height - box.height)}`,
          }}
        />
      ))}
    </div>
  );
};

export default CustomOfficeCrowd;
