import { WALK_CELL_M, WALK_ROWS } from './office-walkable';

import type { FloorPoint } from './floor-plan';

// Finds a walk around the furniture inside one room, on the walkable grid read off the floor art.

export type RoomId = 'cafeteria' | 'rest';
type Rect = readonly [number, number, number, number];

const ROOMS = {
  cafeteria: { rect: [0, 0, 15.4, 14.4], without: [] },
  // The smoking room is a glass box of its own inside the rest area.
  rest: { rect: [15.4, 0, 32, 14.4], without: [[19.1, 9.5, 24.5, 13.4]] },
} as const satisfies Record<RoomId, { rect: Rect; without: readonly Rect[] }>;

const COLS = WALK_ROWS[0]?.length ?? 0;
const ROWS = WALK_ROWS.length;
// Squares beside furniture cost more, so walks keep to the middle of an aisle when there is room.
const NEAR_FURNITURE_COST = 2;
// Half a person's width: a straightened walk keeps this far from furniture on both sides.
const BODY_HALF_M = 0.12;
const SAMPLE_M = 0.05;

type Cell = { i: number; j: number };

const isInside = ([x0, y0, x1, y1]: Rect, x: number, y: number) => x >= x0 && x < x1 && y >= y0 && y < y1;

const centreOf = ({ i, j }: Cell): FloorPoint => ({ x: (i + 0.5) * WALK_CELL_M, y: (j + 0.5) * WALK_CELL_M });

const cellOf = (point: FloorPoint): Cell => ({ i: Math.floor(point.x / WALK_CELL_M), j: Math.floor(point.y / WALK_CELL_M) });

const makeRoom = (room: RoomId) => {
  const { rect, without } = ROOMS[room];
  const isFloor = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= COLS || j >= ROWS || WALK_ROWS[j][i] !== '.') return false;
    const { x, y } = centreOf({ i, j });
    return isInside(rect, x, y) && !without.some((hole) => isInside(hole, x, y));
  };
  // Only the room's largest stretch of connected floor counts: gaps closed in by furniture lead nowhere.
  const area = new Map<number, number>();
  let largest = -1;
  let largestSize = 0;
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      if (!isFloor(i, j) || area.has(j * COLS + i)) continue;
      const id = j * COLS + i;
      const queue: Cell[] = [{ i, j }];
      area.set(id, id);
      for (let k = 0; k < queue.length; k++)
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next = { i: queue[k].i + di, j: queue[k].j + dj };
          if (!isFloor(next.i, next.j) || area.has(next.j * COLS + next.i)) continue;
          area.set(next.j * COLS + next.i, id);
          queue.push(next);
        }
      if (queue.length > largestSize) {
        largest = id;
        largestSize = queue.length;
      }
    }
  const isOpen = (i: number, j: number) => i >= 0 && i < COLS && area.get(j * COLS + i) === largest;
  const isNearFurniture = (i: number, j: number) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([di, dj]) => !isOpen(i + di, j + dj));
  const isOpenAt = (point: FloorPoint) => {
    const { i, j } = cellOf(point);
    return isOpen(i, j);
  };
  return { isOpen, isNearFurniture, isOpenAt };
};

type Room = ReturnType<typeof makeRoom>;
const rooms = new Map<RoomId, Room>();
const roomFor = (room: RoomId) => {
  const known = rooms.get(room);
  if (known) return known;
  const made = makeRoom(room);
  rooms.set(room, made);
  return made;
};

// Seats sit inside their furniture: a walk starts from the nearest open square.
const nearestOpen = (room: Room, from: Cell): Cell | undefined => {
  for (let radius = 0; radius < 16; radius++) {
    const ring: Cell[] = [];
    for (let di = -radius; di <= radius; di++)
      for (let dj = -radius; dj <= radius; dj++)
        if (Math.max(Math.abs(di), Math.abs(dj)) === radius && room.isOpen(from.i + di, from.j + dj))
          ring.push({ i: from.i + di, j: from.j + dj });
    if (ring.length > 0) return ring.sort((a, b) => Math.hypot(a.i - from.i, a.j - from.j) - Math.hypot(b.i - from.i, b.j - from.j))[0];
  }
  return undefined;
};

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

const findCells = (room: Room, start: Cell, goal: Cell): Cell[] | undefined => {
  const key = ({ i, j }: Cell) => j * COLS + i;
  const guess = ({ i, j }: Cell) => {
    const di = Math.abs(i - goal.i);
    const dj = Math.abs(j - goal.j);
    return Math.max(di, dj) + (Math.SQRT2 - 1) * Math.min(di, dj);
  };
  const cost = new Map([[key(start), 0]]);
  const cameFrom = new Map<number, Cell>();
  const open: { cell: Cell; score: number }[] = [{ cell: start, score: guess(start) }];
  const done = new Set<number>();
  while (open.length > 0) {
    open.sort((a, b) => b.score - a.score);
    const next = open.pop();
    if (!next) break;
    const { cell } = next;
    if (done.has(key(cell))) continue;
    if (cell.i === goal.i && cell.j === goal.j) {
      const path = [cell];
      for (let at = cameFrom.get(key(cell)); at; at = cameFrom.get(key(at))) path.unshift(at);
      return path;
    }
    done.add(key(cell));
    for (const [di, dj] of STEPS) {
      const to = { i: cell.i + di, j: cell.j + dj };
      // No cutting a corner of furniture on a diagonal step.
      if (!room.isOpen(to.i, to.j) || !room.isOpen(cell.i + di, cell.j) || !room.isOpen(cell.i, cell.j + dj)) continue;
      const step = (di !== 0 && dj !== 0 ? Math.SQRT2 : 1) * (room.isNearFurniture(to.i, to.j) ? NEAR_FURNITURE_COST : 1);
      const total = (cost.get(key(cell)) ?? 0) + step;
      if (total >= (cost.get(key(to)) ?? Infinity)) continue;
      cost.set(key(to), total);
      cameFrom.set(key(to), cell);
      open.push({ cell: to, score: total + guess(to) });
    }
  }
  return undefined;
};

const hasClearLine = (room: Room, from: FloorPoint, to: FloorPoint) => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length === 0) return true;
  const side = { x: (-(to.y - from.y) / length) * BODY_HALF_M, y: ((to.x - from.x) / length) * BODY_HALF_M };
  for (let walked = 0; walked <= length; walked += SAMPLE_M) {
    const at = { x: from.x + ((to.x - from.x) * walked) / length, y: from.y + ((to.y - from.y) * walked) / length };
    const isClear = [0, 1, -1].every((k) => room.isOpenAt({ x: at.x + side.x * k, y: at.y + side.y * k }));
    if (!isClear) return false;
  }
  return true;
};

// Keeps only the turns: each point jumps to the farthest later point it can walk to in a straight line.
const straighten = (room: Room, points: FloorPoint[]) => {
  const kept = [points[0]];
  let from = 0;
  while (from < points.length - 1) {
    let to = points.length - 1;
    while (to > from + 1 && !hasClearLine(room, points[from], points[to])) to--;
    kept.push(points[to]);
    from = to;
  }
  return kept;
};

// The walk from one point to another inside a room, both ends included. Straight when no way round is found.
export const walkInRoom = (roomId: RoomId, from: FloorPoint, to: FloorPoint): FloorPoint[] => {
  const room = roomFor(roomId);
  const start = nearestOpen(room, cellOf(from));
  const goal = nearestOpen(room, cellOf(to));
  const cells = start && goal ? findCells(room, start, goal) : undefined;
  if (!cells || cells.length < 2) return [from, to];
  const middle = cells.map(centreOf);
  // An end standing on open floor walks from where it is; one inside furniture first steps out to open floor.
  if (room.isOpenAt(from)) middle[0] = from;
  else middle.unshift(from);
  if (room.isOpenAt(to)) middle[middle.length - 1] = to;
  else middle.push(to);
  return straighten(room, middle);
};
