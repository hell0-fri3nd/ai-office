import { projectRaisedToImagePx } from './floor-plan';
import { DOOR_POINTS } from './office-life';

import type { FloorPoint } from './floor-plan';
import type { Walker } from './office-life';

// Sliding glass doors where each room's route crosses the corridor wall. Both walls run along x, so a
// door is two glass leaves in that wall's plane that slide apart along x when someone comes near.

export type Door = { id: string; at: FloorPoint };

export const DOORS: Door[] = DOOR_POINTS;

const LEAF_M = 0.75;
const HEIGHT_M = 2.1;
const TRACK_HEIGHT_M = 2.2;
// Someone this close, in metres, opens the door; it closes once they have walked on.
const SENSE_M = 1.5;
// A full open or close, like a real sensor door: quick, but never a snap.
export const DOOR_TRAVEL_MS = 320;

const ease = (t: number) => t * t * (3 - 2 * t);

// A vertical panel in the wall from x0 to x1, as SVG points in floor-image pixels.
const panel = (y: number, x0: number, x1: number, bottomM: number, topM: number) =>
  [
    projectRaisedToImagePx({ x: x0, y }, bottomM),
    projectRaisedToImagePx({ x: x1, y }, bottomM),
    projectRaisedToImagePx({ x: x1, y }, topM),
    projectRaisedToImagePx({ x: x0, y }, topM),
  ]
    .map(({ x, y: py }) => `${x.toFixed(1)},${py.toFixed(1)}`)
    .join(' ');

const edge = (y: number, x: number, bottomM: number, topM: number) => {
  const a = projectRaisedToImagePx({ x, y }, bottomM);
  const b = projectRaisedToImagePx({ x, y }, topM);
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
};

// open runs from 0 (shut) to 1 (fully open): each leaf slides its own width into the wall.
export const doorShape = ({ at }: Door, open: number) => {
  const slide = ease(open) * LEAF_M;
  const left = { x0: at.x - LEAF_M - slide, x1: at.x - slide };
  const right = { x0: at.x + slide, x1: at.x + LEAF_M + slide };
  return {
    track: panel(at.y, at.x - 2 * LEAF_M, at.x + 2 * LEAF_M, HEIGHT_M, TRACK_HEIGHT_M),
    left: panel(at.y, left.x0, left.x1, 0, HEIGHT_M),
    right: panel(at.y, right.x0, right.x1, 0, HEIGHT_M),
    // Pull bars on the meeting edges.
    leftHandle: edge(at.y, left.x1 - 0.08, 0.8, 1.3),
    rightHandle: edge(at.y, right.x0 + 0.08, 0.8, 1.3),
  };
};

export const isSomeoneAt = ({ at }: Door, crowd: readonly Walker[]) =>
  crowd.some(({ position }) => Math.hypot(position.x - at.x, position.y - at.y) < SENSE_M);
