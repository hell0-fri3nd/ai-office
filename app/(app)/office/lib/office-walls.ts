import { projectRaisedToImagePx } from './floor-plan';
import { DOOR_POINTS } from './office-life';

import type { FloorPoint } from './floor-plan';

// The glass walls on the floor, so people behind one are drawn behind it, not over it.
// Measured on the floor image. Walls already in the art are cut from it piece by piece and laid back
// over the crowd half see-through: invisible where nobody is behind, glass in front of whoever is.
// isDrawn marks a wall the art doesn't have, drawn here instead: the SOC office's and rest area's glass fronts.

type Wall = { from: FloorPoint; to: FloorPoint; heightM: number; isDrawn?: boolean };

const WALLS: Wall[] = [
  // Corridor, back side: the cafeteria's tall glass, then the rest area's glass front (new), broken
  // where the smoking room's own glass front stands on the corridor.
  { from: { x: 0, y: 14.4 }, to: { x: 15.4, y: 14.4 }, heightM: 3.2 },
  { from: { x: 15.4, y: 14.4 }, to: { x: 19.95, y: 14.4 }, heightM: 3.2, isDrawn: true },
  { from: { x: 24.45, y: 14.4 }, to: { x: 32, y: 14.4 }, heightM: 3.2, isDrawn: true },
  // Corridor, front side: the SOC office's glass front (new), then the court fence.
  { from: { x: 0, y: 16.2 }, to: { x: 15.4, y: 16.2 }, heightM: 3.2, isDrawn: true },
  { from: { x: 15.4, y: 16.2 }, to: { x: 32, y: 16.2 }, heightM: 2.2 },
  // Glass between cafeteria and rest area, and between the office and the courts.
  { from: { x: 15.4, y: 0 }, to: { x: 15.4, y: 14.4 }, heightM: 3.2 },
  { from: { x: 15.4, y: 16.2 }, to: { x: 15.4, y: 31.3 }, heightM: 3.2 },
  // The smoking room's glass box, 2.9 m tall. Its front is on the corridor, where its door is.
  { from: { x: 19.95, y: 10.15 }, to: { x: 24.45, y: 10.15 }, heightM: 2.9 },
  { from: { x: 19.95, y: 14.4 }, to: { x: 24.45, y: 14.4 }, heightM: 2.9 },
  { from: { x: 19.95, y: 10.15 }, to: { x: 19.95, y: 14.4 }, heightM: 2.9 },
  { from: { x: 24.45, y: 10.15 }, to: { x: 24.45, y: 14.4 }, heightM: 2.9 },
];

// Short pieces, so each one sorts against the people around it.
const PIECE_M = 0.5;
// The drawn wall leaves a gap this wide either side of a door, where the door's own glass slides.
const DOOR_GAP_M = 1.5;
// Posts on the drawn wall, every this many metres.
const POST_EVERY_M = 1.5;

export type WallPiece = {
  id: string;
  from: FloorPoint;
  to: FloorPoint;
  heightM: number;
  isDrawn: boolean;
  hasPost: boolean;
  // Where the piece stands, for sorting.
  depthAt: FloorPoint;
};

const isInDoorway = (point: FloorPoint) =>
  DOOR_POINTS.some(({ at }) => Math.abs(point.y - at.y) < 0.05 && Math.abs(point.x - at.x) < DOOR_GAP_M);

export const WALL_PIECES: WallPiece[] = WALLS.flatMap((wall, w) => {
  const length = Math.hypot(wall.to.x - wall.from.x, wall.to.y - wall.from.y);
  const count = Math.ceil(length / PIECE_M);
  const at = (t: number) => ({
    x: wall.from.x + ((wall.to.x - wall.from.x) * t) / count,
    y: wall.from.y + ((wall.to.y - wall.from.y) * t) / count,
  });
  return Array.from({ length: count }, (_, i) => {
    const from = at(i);
    const to = at(i + 1);
    const middle = at(i + 0.5);
    const isDrawn = Boolean(wall.isDrawn);
    if (isDrawn && isInDoorway(middle)) return [];
    const along = (i * length) / count;
    return [
      {
        id: `wall-${w}-${i}`,
        from,
        to,
        heightM: wall.heightM,
        isDrawn,
        hasPost: isDrawn && (along % POST_EVERY_M < PIECE_M / 2 || i === 0),
        depthAt: middle,
      },
    ];
  }).flat();
});

// The piece's outline in floor-image pixels: bottom edge, then top edge back.
export const wallOutline = ({ from, to, heightM }: Pick<WallPiece, 'from' | 'to' | 'heightM'>, bottomM = 0, topM = heightM) => [
  projectRaisedToImagePx(from, bottomM),
  projectRaisedToImagePx(to, bottomM),
  projectRaisedToImagePx(to, topM),
  projectRaisedToImagePx(from, topM),
];
