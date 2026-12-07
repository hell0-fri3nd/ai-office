import type { AvatarId } from './avatars';
import type { FloorPoint } from './floor-plan';
import type { Walker } from './office-life';

// Darts in the rest area: a board in a walnut cabinet on the back wall (y = 0), a throw line 2.37 m out.
// Two players take turns, three darts a turn, playing 301: each dart scores where it really lands on the
// board, and the first to bring their score to exactly zero wins; going past zero is a bust and the
// turn's darts don't count. Nobody plays alone: one player waits for another. After each turn the
// thrower walks up and pulls their darts out of the board.

export const DARTS_GROUP = 'darts';

// The board's middle along the wall, and the bull's height: the regulation 1.73 m.
export const BOARD = { x: 23.4, z: 1.73 } as const;
const OCHE_Y = 2.37;
export const DARTS_SPOTS = {
  throw: { x: BOARD.x, y: OCHE_Y + 0.25 },
  wait: { x: BOARD.x + 0.95, y: OCHE_Y + 0.6 },
} as const;
const PULL_SPOT = { x: BOARD.x, y: 0.55 };
// Anyone else who turns up watches from beside the high table.
const WATCH_SPOT = { x: 22.2, y: 3.4 };

// The board is drawn 1.35 times real size, so it can be seen on the map. Scoring uses real sizes.
const DRAW_SCALE = 1.35;
// Ring edges, in metres from the middle of a real board.
const RING = { bull: 0.00635, outerBull: 0.0159, trebleIn: 0.099, trebleOut: 0.107, doubleIn: 0.162, doubleOut: 0.17, board: 0.225 };
// The numbers clockwise from the top.
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

const START_SCORE = 301;
const WALK_M_PER_S = 1.3;
const FLIGHT_MS = 420;
const AIM_MS: [number, number] = [550, 1000];
const LOOK_MS = 900;
const OVER_MS = 5000;
const CALL_MS = 1800;
const ALONE_MAX_MS = 30_000;
// How far a dart lands from where it was aimed, in metres: most land within a few centimetres.
const SPREAD_M = 0.028;
const WILD_CHANCE = 0.04;

type Hit = { u: number; v: number; score: number; ring: 'bull' | 'outer-bull' | 'single' | 'double' | 'treble' | 'miss'; number: number };

type Phase = 'step-up' | 'aim' | 'flight' | 'look' | 'pull' | 'over';

type Match = {
  players: [AvatarId, AvatarId];
  remaining: [number, number];
  turn: 0 | 1;
  turnStart: number;
  darts: Hit[];
  phase: Phase;
  phaseUntil: number;
  flight?: { hit: Hit; from: FloorPoint & { z: number }; startedAt: number };
  call?: { by: AvatarId; text: string; until: number };
};

export type Darts = { match?: Match; waitingSince: Map<AvatarId, number>; version: number };

export const startDarts = (): Darts => ({ waitingSince: new Map(), version: 0 });

export const isPlayingDarts = (walker: Walker) => walker.spot.activity === 'darts' && !walker.isWalking;

const random = (min: number, max: number) => min + Math.random() * (max - min);
const distance = (a: FloorPoint, b: FloorPoint) => Math.hypot(a.x - b.x, a.y - b.y);
// Roughly normal: the sum of three uniform draws.
const gaussian = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;

// Where on a real board a number and ring are, as (u right, v up) in metres.
const pointOf = (number: number, radius: number) => {
  const angle = (ORDER.indexOf(number) * 18 * Math.PI) / 180;
  return { u: radius * Math.sin(angle), v: radius * Math.cos(angle) };
};

// What a dart scores where it lands.
export const scoreAt = (u: number, v: number): Hit => {
  const r = Math.hypot(u, v);
  if (r <= RING.bull) return { u, v, score: 50, ring: 'bull', number: 50 };
  if (r <= RING.outerBull) return { u, v, score: 25, ring: 'outer-bull', number: 25 };
  const angle = ((Math.atan2(u, v) * 180) / Math.PI + 360) % 360;
  const number = ORDER[Math.round(angle / 18) % 20];
  if (r > RING.doubleOut) return { u, v, score: 0, ring: 'miss', number };
  if (r >= RING.doubleIn) return { u, v, score: number * 2, ring: 'double', number };
  if (r >= RING.trebleIn && r <= RING.trebleOut) return { u, v, score: number * 3, ring: 'treble', number };
  return { u, v, score: number, ring: 'single', number };
};

// Where a player aims with this many points left: big trebles first, then a finish on exactly zero.
const aimFor = (left: number) => {
  const treble = (RING.trebleIn + RING.trebleOut) / 2;
  const double = (RING.doubleIn + RING.doubleOut) / 2;
  const single = 0.135;
  if (left > 60) return pointOf(20, treble);
  if (left === 50) return { u: 0, v: 0 };
  if (left === 25) return { u: 0, v: 0.011 };
  if (left <= 20) return pointOf(left, single);
  if (left <= 40 && left % 2 === 0) return pointOf(left / 2, double);
  if (left % 3 === 0) return pointOf(left / 3, treble);
  // Leave an easy finish: 20 with a single, or 40 with double 20.
  return left <= 40 ? pointOf(left - 20, single) : pointOf(left - 40, single);
};

const throwDart = (left: number): Hit => {
  const aim = aimFor(left);
  const spread = Math.random() < WILD_CHANCE ? SPREAD_M * 3 : SPREAD_M;
  return scoreAt(aim.u + gaussian() * spread, aim.v + gaussian() * spread);
};

const callFor = (hit: Hit) => {
  if (hit.ring === 'bull') return 'Bullseye!';
  if (hit.ring === 'treble' && hit.number >= 17) return `Treble ${hit.number}!`;
  if (hit.ring === 'miss') return 'Missed the board.';
  return undefined;
};

const say = (match: Match, text: string, now: number) => {
  match.call = { by: match.players[match.turn], text, until: now + CALL_MS };
};

// Walks someone towards a point, facing the board once they get there.
const walkTo = (walker: Walker, to: FloorPoint, elapsedMs: number) => {
  const gap = distance(walker.position, to);
  const step = Math.min(gap, (WALK_M_PER_S * elapsedMs) / 1000);
  walker.isStepping = step > 0.002;
  if (step > 0) {
    const dx = to.x - walker.position.x;
    const dy = to.y - walker.position.y;
    walker.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    walker.position = { x: walker.position.x + (dx / gap) * step, y: walker.position.y + (dy / gap) * step };
    walker.stride += step;
  }
  if (gap - step < 0.01) walker.facing = 'up';
  return gap - step < 0.01;
};

export const stepDarts = (darts: Darts, crowd: readonly Walker[], now: number, elapsedMs: number, isReducedMotion: boolean) => {
  const present = crowd.filter(isPlayingDarts);
  crowd.forEach((walker) => {
    if (!isPlayingDarts(walker)) darts.waitingSince.delete(walker.id);
  });
  present.forEach((walker) => {
    if (!darts.waitingSince.has(walker.id)) darts.waitingSince.set(walker.id, now);
  });

  let { match } = darts;
  if (match && (isReducedMotion || match.players.some((id) => !present.some((walker) => walker.id === id)))) {
    match = undefined;
    darts.version += 1;
  }
  if (match?.phase === 'over' && now >= match.phaseUntil) {
    // After a game, about half the players stay on for another.
    match.players.forEach((id) => {
      const walker = crowd.find((one) => one.id === id);
      if (walker) walker.leavesAt = now + (Math.random() < 0.5 ? random(500, 3000) : 90_000);
    });
    match = undefined;
    darts.version += 1;
  }
  if (!match && !isReducedMotion && present.length >= 2) {
    const [a, b] = [...present].sort((p, q) => (darts.waitingSince.get(p.id) ?? now) - (darts.waitingSince.get(q.id) ?? now));
    const turn = (Math.random() < 0.5 ? 0 : 1) as 0 | 1;
    match = { players: [a.id, b.id], remaining: [START_SCORE, START_SCORE], turn, turnStart: START_SCORE, darts: [], phase: 'step-up', phaseUntil: now + 1200 };
    darts.version += 1;
  }
  darts.match = match;

  // Anyone not in the game watches, and someone alone gives up after a while.
  const watchers = present.filter((walker) => !match?.players.includes(walker.id));
  watchers.forEach((walker, i) => {
    if (isReducedMotion) return;
    walkTo(walker, { x: WATCH_SPOT.x - i * 0.6, y: WATCH_SPOT.y + i * 0.3 }, elapsedMs);
    if (!match && present.length === 1) walker.leavesAt = Math.min(walker.leavesAt, (darts.waitingSince.get(walker.id) ?? now) + ALONE_MAX_MS);
  });
  if (!match) return;

  const thrower = crowd.find(({ id }) => id === match.players[match.turn]);
  const other = crowd.find(({ id }) => id === match.players[match.turn === 0 ? 1 : 0]);
  if (!thrower || !other) return;
  [thrower, other].forEach((walker) => (walker.leavesAt = Math.max(walker.leavesAt, now + 3000)));
  walkTo(other, DARTS_SPOTS.wait, elapsedMs);
  const atLine = walkTo(thrower, match.phase === 'pull' ? PULL_SPOT : DARTS_SPOTS.throw, elapsedMs);

  if (match.phase === 'step-up' && atLine && now >= match.phaseUntil) {
    match.phase = 'aim';
    match.phaseUntil = now + random(...AIM_MS);
  } else if (match.phase === 'aim' && now >= match.phaseUntil) {
    const hit = throwDart(match.remaining[match.turn]);
    match.flight = { hit, from: { x: thrower.position.x + 0.12, y: thrower.position.y - 0.05, z: 1.62 }, startedAt: now };
    match.phase = 'flight';
    match.phaseUntil = now + FLIGHT_MS;
  } else if (match.phase === 'flight' && now >= match.phaseUntil && match.flight) {
    const { hit } = match.flight;
    match.flight = undefined;
    match.darts.push(hit);
    darts.version += 1;
    const left = match.remaining[match.turn] - hit.score;
    const turnTotal = match.darts.reduce((sum, dart) => sum + dart.score, 0);
    if (left < 0) {
      // Bust: back to the score at the start of the turn.
      match.remaining[match.turn] = match.turnStart;
      say(match, 'Bust!', now);
      match.phase = 'look';
      match.phaseUntil = now + LOOK_MS;
    } else if (left === 0) {
      match.remaining[match.turn] = 0;
      say(match, 'Game shot!', now);
      match.phase = 'over';
      match.phaseUntil = now + OVER_MS;
    } else {
      match.remaining[match.turn] = left;
      const call = callFor(hit);
      if (match.darts.length === 3) {
        say(match, turnTotal === 180 ? 'One hundred and eighty!' : call ?? `${turnTotal}.`, now);
        match.phase = 'look';
        match.phaseUntil = now + LOOK_MS;
      } else {
        if (call) say(match, call, now);
        match.phase = 'aim';
        match.phaseUntil = now + random(...AIM_MS);
      }
    }
  } else if (match.phase === 'look' && now >= match.phaseUntil) {
    match.phase = 'pull';
  } else if (match.phase === 'pull' && atLine) {
    // At the board: pull the darts out, and it's the other player's turn.
    match.darts = [];
    darts.version += 1;
    match.turn = match.turn === 0 ? 1 : 0;
    match.turnStart = match.remaining[match.turn];
    match.phase = 'step-up';
    match.phaseUntil = now + 500;
  }
};

// What someone at the board is saying.
export const dartsLineOf = (darts: Darts, id: AvatarId, now: number) => {
  const call = darts.match?.call;
  return call && call.by === id && now < call.until ? call.text : undefined;
};

// A point on the wall in floor terms: along the wall, out from it, and up.
export type WallPoint = { x: number; y: number; z: number };
const onBoard = (u: number, v: number): WallPoint => ({ x: BOARD.x + u * DRAW_SCALE, y: 0.02, z: BOARD.z + v * DRAW_SCALE });

// The dart in the air, if one is: from the hand to where it lands, with a slight lob.
export const dartInFlight = (darts: Darts, now: number): WallPoint | undefined => {
  const flight = darts.match?.flight;
  if (!flight) return undefined;
  const t = Math.min(1, (now - flight.startedAt) / FLIGHT_MS);
  const to = onBoard(flight.hit.u, flight.hit.v);
  return {
    x: flight.from.x + (to.x - flight.from.x) * t,
    y: flight.from.y + (to.y - flight.from.y) * t,
    z: flight.from.z + (to.z - flight.from.z) * t + 0.18 * 4 * t * (1 - t),
  };
};

// --- The cabinet, drawn pixel by pixel into a small canvas laid over the floor image. ---

const IMG = { ox: 948, oy: 101, sx: 29.8, sy: 14.9, sz: 29.8 };
const toImg = (x: number, y: number, z: number) => ({ x: IMG.ox + (x - y) * IMG.sx, y: IMG.oy + (x + y) * IMG.sy - z * IMG.sz });

const HALF = 0.375;
const DOOR = 0.4;
const RIM = 0.045;
const CAB = { x0: BOARD.x - HALF, x1: BOARD.x + HALF, z0: BOARD.z - HALF, z1: BOARD.z + HALF };

// The canvas covers the open cabinet and the darts sticking out of it, in floor-image pixels.
export const DART_CORNER_BOX = (() => {
  const corners = [CAB.x0 - DOOR, CAB.x1 + DOOR].flatMap((x) => [CAB.z0, CAB.z1].map((z) => toImg(x, 0, z)));
  const x = Math.floor(Math.min(...corners.map((c) => c.x))) - 8;
  const y = Math.floor(Math.min(...corners.map((c) => c.y))) - 2;
  return { x, y, width: Math.ceil(Math.max(...corners.map((c) => c.x))) - x + 2, height: Math.ceil(Math.max(...corners.map((c) => c.y))) - y + 10 };
})();

const COLOURS = {
  black: '#1c1c1e', sisal: '#e2d4b7', red: '#c4322c', green: '#2f8a4a',
  wood: '#66442a', woodLit: '#865e3c', back: '#1f1d1c', slate: '#2d3a33', slateLit: '#34443c', chalk: '#e8e6e0',
  flight: '#f2d21b', flightShade: '#c4a00f', barrel: '#2c3030', tip: '#c8c8c8',
} as const;
export const DART_COLOURS = COLOURS;

const boardColour = (u: number, v: number) => {
  const r = Math.hypot(u, v);
  if (r > RING.board) return undefined;
  if (r > RING.doubleOut) return COLOURS.black;
  if (r <= RING.bull) return COLOURS.red;
  if (r <= RING.outerBull) return COLOURS.green;
  const angle = ((Math.atan2(u, v) * 180) / Math.PI + 360) % 360;
  const isDark = Math.round(angle / 18) % 20 % 2 === 0;
  const isRing = (r >= RING.trebleIn && r <= RING.trebleOut) || (r >= RING.doubleIn && r <= RING.doubleOut);
  if (isRing) return isDark ? COLOURS.red : COLOURS.green;
  return isDark ? COLOURS.black : COLOURS.sisal;
};

const cabinetColour = (x: number, z: number) => {
  if (z < CAB.z0 || z > CAB.z1) return undefined;
  const inBody = x >= CAB.x0 && x <= CAB.x1;
  const inLeft = x >= CAB.x0 - DOOR && x < CAB.x0;
  const inRight = x > CAB.x1 && x <= CAB.x1 + DOOR;
  if (!inBody && !inLeft && !inRight) return undefined;
  const across = inBody ? Math.min(x - CAB.x0, CAB.x1 - x) : inLeft ? Math.min(x - (CAB.x0 - DOOR), CAB.x0 - x) : Math.min(x - CAB.x1, CAB.x1 + DOOR - x);
  const edge = Math.min(z - CAB.z0, CAB.z1 - z, across);
  if (edge < RIM) return CAB.z1 - z < RIM ? COLOURS.woodLit : COLOURS.wood;
  if (inBody) return COLOURS.back;
  return CAB.z1 - z < RIM * 2.2 ? COLOURS.slateLit : COLOURS.slate;
};

// Chalk digits, 3 by 5.
const DIGITS: Record<string, string[]> = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
};

export type DartCorner = { scores?: [number, number]; turn?: 0 | 1; darts: { u: number; v: number }[] };

export const cornerOf = (darts: Darts): DartCorner => {
  const { match } = darts;
  if (!match) return { darts: [] };
  return { scores: match.remaining, turn: match.turn, darts: match.darts };
};

// Draws the cabinet, the board, the chalk scores and the darts in the board.
export const drawDartCorner = (ctx: CanvasRenderingContext2D, corner: DartCorner) => {
  const box = DART_CORNER_BOX;
  ctx.clearRect(0, 0, box.width, box.height);
  const put = (px: number, py: number, colour: string) => {
    ctx.fillStyle = colour;
    ctx.fillRect(Math.round(px) - box.x, Math.round(py) - box.y, 1, 1);
  };
  for (let py = box.y; py < box.y + box.height; py++) {
    for (let px = box.x; px < box.x + box.width; px++) {
      // The wall point under this pixel: along the wall, and up.
      const x = (px + 0.5 - IMG.ox) / IMG.sx;
      const z = (IMG.oy + x * IMG.sy - (py + 0.5)) / IMG.sz;
      const colour = boardColour((x - BOARD.x) / DRAW_SCALE, (z - BOARD.z) / DRAW_SCALE) ?? cabinetColour(x, z);
      if (colour) put(px, py, colour);
    }
  }
  // Chalk: each player's score on their door, leaning with the wall, and a tick under whose turn it is.
  const doors = [CAB.x0 - DOOR + 0.04, CAB.x1 + 0.04];
  corner.scores?.forEach((score, side) => {
    const origin = toImg(doors[side], 0, CAB.z1 - 0.12);
    [...String(score).padStart(3, ' ')].forEach((char, i) =>
      DIGITS[char]?.forEach((row, gy) =>
        [...row].forEach((bit, gx) => {
          const col = i * 4 + gx;
          if (bit === '1') put(origin.x + col, origin.y + col * 0.5 + gy, COLOURS.chalk);
        }),
      ),
    );
    if (corner.turn === side) for (let col = 0; col < 11; col++) put(origin.x + col, origin.y + col * 0.5 + 8, COLOURS.chalk);
  });
  // Darts in the board stick out towards the room: tip, barrel, then the yellow flight.
  corner.darts.forEach(({ u, v }) => {
    const tip = toImg(BOARD.x + u * DRAW_SCALE, 0, BOARD.z + v * DRAW_SCALE);
    const parts: [number, number, string][] = [[0, 0, COLOURS.tip], [-1, 1, COLOURS.barrel], [-2, 1, COLOURS.barrel], [-3, 2, COLOURS.flightShade], [-4, 2, COLOURS.flight], [-4, 3, COLOURS.flight], [-5, 3, COLOURS.flight]];
    parts.forEach(([dx, dy, colour]) => put(tip.x + dx, tip.y + dy, colour));
  });
};
