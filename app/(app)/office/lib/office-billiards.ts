import { SPRITE_SCALE } from './avatars';
import { imagePxToMeters, projectRaisedToImagePx } from './floor-plan';

import type { AvatarId, Facing } from './avatars';
import type { FloorPoint } from './floor-plan';
import type { Walker } from './office-life';

// Pool on the rest area's green table. Players walk round the table to line up behind the cue ball,
// aim with a few practice strokes, and strike. The balls roll and slow on the cloth, bounce off the
// cushions and each other, and drop into the pockets. Pot a ball and you shoot again; miss and it is
// the other player's turn. One player alone practises.

// Measured on the floor image: the cloth inside the cushions, and its height.
export const POOL_TABLE = { x0: 17.2, x1: 19.6, y0: 1.7, y1: 2.85, heightM: 0.82 } as const;
const LENGTH_M = POOL_TABLE.x1 - POOL_TABLE.x0;
const WIDTH_M = POOL_TABLE.y1 - POOL_TABLE.y0;
const MID_X = (POOL_TABLE.x0 + POOL_TABLE.x1) / 2;

export const BILLIARDS_GROUP = 'billiards';
// Where players arrive and leave from: the long side facing the viewer.
export const BILLIARDS_SPOTS = [
  { x: 17.9, y: POOL_TABLE.y1 + 0.45 },
  { x: 19.3, y: POOL_TABLE.y1 + 0.45 },
] as const;

export const POOL_COLOURS = {
  cloth: '#4f7f57',
  pocket: '#222228',
  shaft: '#e2c995',
  butt: '#3a2416',
} as const;

// The cue ball, then balls 1 to 8 as solids; 9 to 15 are the same colours as stripes.
const BALL_COLOURS = ['#f4f1e8', '#e8c33a', '#2f5fb8', '#c8362e', '#6b3fa0', '#e07a2a', '#2f8f4a', '#7a2630', '#1a1a1a'] as const;
export const POOL_BALL_COUNT = 16;
export const poolBallLook = (index: number) => ({ colour: BALL_COLOURS[index > 8 ? index - 8 : index], isStriped: index > 8 });

// Ball positions are kept on the cloth: u along the table's length (x), v across it (y), in metres.
type Vec = { u: number; v: number };
type Ball = { at: Vec; velocity: Vec; isPotted: boolean };

const BALL_RADIUS_M = 0.0286;
// The cloth slows a rolling ball by about this much every second.
const ROLLING_DRAG = 0.55;
const CUSHION_BOUNCE = 0.72;
const BALL_BOUNCE = 0.93;
const STOPPED_M_PER_S = 0.01;
const SUBSTEP_MS = 2;

const POCKETS: (Vec & { radius: number })[] = [
  { u: 0, v: 0, radius: 0.075 },
  { u: LENGTH_M / 2, v: 0, radius: 0.06 },
  { u: LENGTH_M, v: 0, radius: 0.075 },
  { u: 0, v: WIDTH_M, radius: 0.075 },
  { u: LENGTH_M / 2, v: WIDTH_M, radius: 0.06 },
  { u: LENGTH_M, v: WIDTH_M, radius: 0.075 },
];

const HEAD_SPOT: Vec = { u: LENGTH_M * 0.25, v: WIDTH_M / 2 };
const FOOT_SPOT: Vec = { u: LENGTH_M * 0.72, v: WIDTH_M / 2 };

const add = (a: Vec, b: Vec): Vec => ({ u: a.u + b.u, v: a.v + b.v });
const sub = (a: Vec, b: Vec): Vec => ({ u: a.u - b.u, v: a.v - b.v });
const scale = (a: Vec, k: number): Vec => ({ u: a.u * k, v: a.v * k });
const dot = (a: Vec, b: Vec) => a.u * b.u + a.v * b.v;
const length = (a: Vec) => Math.hypot(a.u, a.v);
const unit = (a: Vec): Vec => scale(a, 1 / (length(a) || 1));
const rotate = (a: Vec, angle: number): Vec => ({ u: a.u * Math.cos(angle) - a.v * Math.sin(angle), v: a.u * Math.sin(angle) + a.v * Math.cos(angle) });

const toFloor = ({ u, v }: Vec): FloorPoint => ({ x: POOL_TABLE.x0 + u, y: POOL_TABLE.y0 + v });

// A fresh rack: the cue ball on the head spot, the fifteen in a triangle at the foot with the 8 in the
// middle and a solid and a stripe in the back corners. Each ball sits at its own number.
const RACK_ROWS = [[1], [9, 2], [10, 8, 3], [11, 7, 14, 4], [5, 13, 15, 6, 12]] as const;
const rack = (): Ball[] => {
  const gap = BALL_RADIUS_M * 2.02;
  const spots: Vec[] = [HEAD_SPOT];
  RACK_ROWS.forEach((row, r) =>
    row.forEach((ball, i) => {
      spots[ball] = { u: FOOT_SPOT.u + r * gap * 0.87, v: FOOT_SPOT.v + (i - (row.length - 1) / 2) * gap };
    }),
  );
  return spots.map((at) => ({ at: { ...at }, velocity: { u: 0, v: 0 }, isPotted: false }));
};

// --- Walking round the table ---------------------------------------------------------------------
// Players keep to a loop this far out from the cloth, so nobody walks through the table.
const LOOP_OFFSET_M = 0.45;
const LOOP = { x0: POOL_TABLE.x0 - LOOP_OFFSET_M, x1: POOL_TABLE.x1 + LOOP_OFFSET_M, y0: POOL_TABLE.y0 - LOOP_OFFSET_M, y1: POOL_TABLE.y1 + LOOP_OFFSET_M };
const LOOP_W = LOOP.x1 - LOOP.x0;
const LOOP_H = LOOP.y1 - LOOP.y0;
const LOOP_LENGTH = 2 * (LOOP_W + LOOP_H);

// Distance along the loop (clockwise from the back-left corner) to a point, and back again.
const loopPoint = (s: number): FloorPoint => {
  const d = ((s % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH;
  if (d < LOOP_W) return { x: LOOP.x0 + d, y: LOOP.y0 };
  if (d < LOOP_W + LOOP_H) return { x: LOOP.x1, y: LOOP.y0 + d - LOOP_W };
  if (d < 2 * LOOP_W + LOOP_H) return { x: LOOP.x1 - (d - LOOP_W - LOOP_H), y: LOOP.y1 };
  return { x: LOOP.x0, y: LOOP.y1 - (d - 2 * LOOP_W - LOOP_H) };
};

const loopDistance = ({ x, y }: FloorPoint) => {
  const cx = Math.min(LOOP.x1, Math.max(LOOP.x0, x));
  const cy = Math.min(LOOP.y1, Math.max(LOOP.y0, y));
  const sides = [
    { d: Math.abs(y - LOOP.y0), s: cx - LOOP.x0 },
    { d: Math.abs(x - LOOP.x1), s: LOOP_W + cy - LOOP.y0 },
    { d: Math.abs(y - LOOP.y1), s: LOOP_W + LOOP_H + LOOP.x1 - cx },
    { d: Math.abs(x - LOOP.x0), s: 2 * LOOP_W + LOOP_H + LOOP.y1 - cy },
  ];
  return sides.reduce((best, side) => (side.d < best.d ? side : best)).s;
};

const WALK_M_PER_S = 1.1;
// Waiting players keep this far from where the shooter stands, so the two don't overlap.
const STAND_CLEAR_M = 1.2;

const faceTowards = (from: FloorPoint, to: FloorPoint): Facing => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
};

// The table and its rails, with a little room to spare: a straight walk that crosses this goes round.
const TABLE_CLEARANCE_M = 0.25;
const crossesTable = (a: FloorPoint, b: FloorPoint) => {
  const box = { x0: POOL_TABLE.x0 - TABLE_CLEARANCE_M, x1: POOL_TABLE.x1 + TABLE_CLEARANCE_M, y0: POOL_TABLE.y0 - TABLE_CLEARANCE_M, y1: POOL_TABLE.y1 + TABLE_CLEARANCE_M };
  let enter = 0;
  let exit = 1;
  const slab = (from: number, delta: number, lo: number, hi: number) => {
    if (Math.abs(delta) < 1e-9) return from > lo && from < hi;
    const t1 = (lo - from) / delta;
    const t2 = (hi - from) / delta;
    enter = Math.max(enter, Math.min(t1, t2));
    exit = Math.min(exit, Math.max(t1, t2));
    return enter < exit;
  };
  return slab(a.x, b.x - a.x, box.x0, box.x1) && slab(a.y, b.y - a.y, box.y0, box.y1);
};

const isNearTable = ({ x, y }: FloorPoint) =>
  x > POOL_TABLE.x0 - TABLE_CLEARANCE_M && x < POOL_TABLE.x1 + TABLE_CLEARANCE_M && y > POOL_TABLE.y0 - TABLE_CLEARANCE_M && y < POOL_TABLE.y1 + TABLE_CLEARANCE_M;

const stepStraight = (from: FloorPoint, to: FloorPoint, budget: number) => {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  if (distance <= budget) return { at: to, used: distance };
  const k = budget / distance;
  return { at: { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }, used: budget };
};

// Walks towards a goal at walking pace: straight when the way is clear, otherwise onto the loop and
// round it the shorter way until the goal is in clear view. Returns true on arrival.
const walkTowards = (walker: Walker, goal: FloorPoint, elapsedMs: number) => {
  const start = walker.position;
  let budget = (WALK_M_PER_S * elapsedMs) / 1000;
  for (let leg = 0; leg < 64 && budget > 1e-6; leg += 1) {
    if (!crossesTable(walker.position, goal)) {
      const { at, used } = stepStraight(walker.position, goal, budget);
      walker.position = at;
      budget -= used;
      break;
    }
    const here = loopDistance(walker.position);
    const onLoop = loopPoint(here);
    if (Math.hypot(onLoop.x - walker.position.x, onLoop.y - walker.position.y) > 0.01) {
      const { at, used } = stepStraight(walker.position, onLoop, budget);
      walker.position = at;
      budget -= used;
      continue;
    }
    let around = loopDistance(goal) - here;
    if (around > LOOP_LENGTH / 2) around -= LOOP_LENGTH;
    if (around < -LOOP_LENGTH / 2) around += LOOP_LENGTH;
    // Go round in small steps, so the clear view to the goal is noticed as soon as it opens up.
    const step = Math.sign(around) * Math.min(Math.abs(around), budget, 0.1);
    if (Math.abs(step) < 1e-6) break;
    walker.position = loopPoint(here + step);
    budget -= Math.abs(step);
  }
  const moved = Math.hypot(walker.position.x - start.x, walker.position.y - start.y);
  walker.isStepping = moved > 0.0005;
  walker.stride += moved;
  if (walker.isStepping) walker.facing = faceTowards(start, walker.position);
  return Math.hypot(goal.x - walker.position.x, goal.y - walker.position.y) < 0.02;
};

// --- The game --------------------------------------------------------------------------------------

type Phase = 'walk' | 'aim' | 'strike' | 'rolling' | 'rerack';

export type Billiards = {
  balls: Ball[];
  shooter?: AvatarId;
  phase: Phase;
  phaseUntil: number;
  // The shot being played: where the shooter stands, the cue's direction, and how hard.
  standAt?: FloorPoint;
  aim?: Vec;
  speed: number;
  struckAt: number;
  // Where the cue ball sat when it was struck, for the follow-through.
  strikeFrom?: Vec;
  // The first shot after a rack: straight into the triangle, hard.
  isBreak: boolean;
  pottedThisShot: number;
  isScratch: boolean;
};

const AIM_MS: readonly [number, number] = [1300, 2400];
const STRIKE_MS = 140;
const FOLLOW_MS = 320;
const RERACK_MS = 1800;
// Heading home this long before their visit ends, so they leave from their own spot.
const HOME_BEFORE_LEAVING_MS = 6000;

const between = (min: number, max: number) => min + Math.random() * (max - min);

export const startBilliards = (): Billiards => ({ balls: rack(), phase: 'walk', phaseUntil: 0, speed: 0, struckAt: -Infinity, pottedThisShot: 0, isScratch: false, isBreak: true });

export const isPlayingBilliards = (walker: Walker) => walker.spot.activity === 'billiards' && !walker.isWalking;

const isLeavingSoon = (walker: Walker, now: number) => walker.leavesAt - now < HOME_BEFORE_LEAVING_MS;

// The easiest pot on the table: the object ball and pocket with the straightest, shortest line.
const planShot = (balls: Ball[]) => {
  const cue = balls[0];
  let best: { aim: Vec; speed: number; score: number } | undefined;
  balls.slice(1).forEach((ball) => {
    if (ball.isPotted) return;
    POCKETS.forEach((pocket) => {
      const toPocket = sub(pocket, ball.at);
      const ghost = sub(ball.at, scale(unit(toPocket), BALL_RADIUS_M * 2));
      const toGhost = sub(ghost, cue.at);
      const cut = Math.acos(Math.max(-1, Math.min(1, dot(unit(toGhost), unit(toPocket)))));
      if (cut > 1.2) return;
      const score = cut * 1.5 + length(toGhost) * 0.4 + length(toPocket) * 0.3;
      if (best && best.score <= score) return;
      best = { aim: unit(toGhost), speed: Math.min(2.8, 0.9 + 0.75 * (length(toGhost) + length(toPocket))), score };
    });
  });
  if (best) return best;
  // Nothing to pot: hit the nearest ball firmly.
  const target = balls.slice(1).find((ball) => !ball.isPotted)?.at ?? FOOT_SPOT;
  return { aim: unit(sub(target, cue.at)), speed: 2.2, score: 9 };
};

// Behind the cue ball on the line of the shot, just off the cloth.
const standFor = (cue: Vec, aim: Vec): FloorPoint => {
  const back = scale(aim, -1);
  const toEdgeU = back.u > 0 ? (LENGTH_M - cue.u) / back.u : back.u < 0 ? -cue.u / back.u : Infinity;
  const toEdgeV = back.v > 0 ? (WIDTH_M - cue.v) / back.v : back.v < 0 ? -cue.v / back.v : Infinity;
  // Back along the line until clear of the rails, whatever the angle.
  let t = Math.min(toEdgeU, toEdgeV);
  while (isNearTable(toFloor(add(cue, scale(back, t)))) && t < 3) t += 0.02;
  return toFloor(add(cue, scale(back, t + 0.08)));
};

const BREAK_SPEED_M_PER_S = 3.6;

const lineUp = (game: Billiards, now: number) => {
  const shot = game.isBreak ? { aim: unit(sub(FOOT_SPOT, game.balls[0].at)), speed: BREAK_SPEED_M_PER_S } : planShot(game.balls);
  // Nobody is perfect: a degree or two off, more on long shots.
  game.aim = rotate(shot.aim, between(-1, 1) * 0.022);
  game.speed = shot.speed;
  game.standAt = standFor(game.balls[0].at, game.aim);
  game.phase = 'walk';
  game.phaseUntil = now;
};

const isMoving = (ball: Ball) => !ball.isPotted && length(ball.velocity) > STOPPED_M_PER_S;

const simulate = (game: Billiards, elapsedMs: number) => {
  const balls = game.balls;
  for (let t = 0; t < elapsedMs; t += SUBSTEP_MS) {
    const dt = Math.min(SUBSTEP_MS, elapsedMs - t) / 1000;
    balls.forEach((ball) => {
      if (ball.isPotted) return;
      const speed = length(ball.velocity);
      if (speed <= STOPPED_M_PER_S) {
        ball.velocity = { u: 0, v: 0 };
        return;
      }
      ball.velocity = scale(ball.velocity, Math.max(0, speed - ROLLING_DRAG * dt) / speed);
      ball.at = add(ball.at, scale(ball.velocity, dt));
      const pocket = POCKETS.find((p) => length(sub(ball.at, p)) < p.radius);
      if (pocket) {
        ball.isPotted = true;
        ball.velocity = { u: 0, v: 0 };
        if (ball === balls[0]) game.isScratch = true;
        else game.pottedThisShot += 1;
        return;
      }
      if (ball.at.u < BALL_RADIUS_M || ball.at.u > LENGTH_M - BALL_RADIUS_M) {
        ball.at.u = Math.min(LENGTH_M - BALL_RADIUS_M, Math.max(BALL_RADIUS_M, ball.at.u));
        ball.velocity.u *= -CUSHION_BOUNCE;
      }
      if (ball.at.v < BALL_RADIUS_M || ball.at.v > WIDTH_M - BALL_RADIUS_M) {
        ball.at.v = Math.min(WIDTH_M - BALL_RADIUS_M, Math.max(BALL_RADIUS_M, ball.at.v));
        ball.velocity.v *= -CUSHION_BOUNCE;
      }
    });
    // Equal balls meeting: they swap the part of their speed along the line between them.
    for (let i = 0; i < balls.length; i += 1) {
      for (let j = i + 1; j < balls.length; j += 1) {
        const a = balls[i];
        const b = balls[j];
        if (a.isPotted || b.isPotted) continue;
        const between = sub(b.at, a.at);
        const distance = length(between);
        if (distance >= BALL_RADIUS_M * 2 || distance === 0) continue;
        const normal = scale(between, 1 / distance);
        const overlap = BALL_RADIUS_M * 2 - distance;
        a.at = sub(a.at, scale(normal, overlap / 2));
        b.at = add(b.at, scale(normal, overlap / 2));
        const closing = dot(sub(a.velocity, b.velocity), normal);
        if (closing <= 0) continue;
        const impulse = scale(normal, (closing * (1 + BALL_BOUNCE)) / 2);
        a.velocity = sub(a.velocity, impulse);
        b.velocity = add(b.velocity, impulse);
      }
    }
  }
};

const isFree = (balls: Ball[], at: Vec) => balls.slice(1).every((ball) => ball.isPotted || length(sub(ball.at, at)) > BALL_RADIUS_M * 2.2);

const endShot = (game: Billiards, players: Walker[], now: number) => {
  const keepsTurn = game.pottedThisShot > 0 && !game.isScratch;
  if (game.isScratch) {
    const cue = game.balls[0];
    cue.isPotted = false;
    cue.at = isFree(game.balls, HEAD_SPOT) ? { ...HEAD_SPOT } : { u: HEAD_SPOT.u - 0.15, v: HEAD_SPOT.v };
  }
  game.isScratch = false;
  game.pottedThisShot = 0;
  if (!keepsTurn && players.length > 1) game.shooter = players.find((player) => player.id !== game.shooter)?.id ?? game.shooter;
  const left = game.balls.slice(1).filter((ball) => !ball.isPotted).length;
  if (left <= 1) {
    game.phase = 'rerack';
    game.phaseUntil = now + RERACK_MS;
    return;
  }
  lineUp(game, now);
};

export const stepBilliards = (game: Billiards, crowd: readonly Walker[], now: number, elapsedMs: number, isReducedMotion: boolean) => {
  const players = crowd.filter(isPlayingBilliards);
  if (isReducedMotion || players.length === 0) {
    players.forEach((player) => (player.isStepping = false));
    if (players.length === 0 && game.phase !== 'rolling') game.shooter = undefined;
    if (game.phase === 'rolling') simulate(game, elapsedMs);
    return;
  }

  const active = players.filter((player) => !isLeavingSoon(player, now));
  if (!game.shooter || !active.some((player) => player.id === game.shooter)) {
    game.shooter = active[0]?.id;
    if (game.shooter && game.phase !== 'rolling' && game.phase !== 'rerack') lineUp(game, now);
  }

  if (game.phase === 'rolling') {
    simulate(game, elapsedMs);
    if (!game.balls.some(isMoving)) endShot(game, active, now);
  } else if (game.phase === 'rerack' && now >= game.phaseUntil) {
    game.balls = rack();
    game.isBreak = true;
    lineUp(game, now);
  }

  const shooter = players.find((player) => player.id === game.shooter);
  players.forEach((player) => {
    if (player !== shooter) {
      // Waiting players go home if they are about to leave, and step out of the shooter's way.
      let goal: FloorPoint = isLeavingSoon(player, now) ? player.spot.at : player.position;
      const shooterGoal = game.standAt;
      if (!isLeavingSoon(player, now) && shooterGoal && Math.hypot(shooterGoal.x - player.position.x, shooterGoal.y - player.position.y) < STAND_CLEAR_M) {
        goal = loopPoint(loopDistance(shooterGoal) + LOOP_LENGTH / 2);
      }
      const arrived = walkTowards(player, goal, elapsedMs);
      if (arrived && game.standAt && !player.isStepping) player.facing = faceTowards(player.position, toFloor(game.balls[0].at));
      return;
    }
    if (isLeavingSoon(player, now)) {
      walkTowards(player, player.spot.at, elapsedMs);
      return;
    }
    if (game.phase === 'walk' && game.standAt) {
      if (walkTowards(player, game.standAt, elapsedMs)) {
        player.facing = faceTowards(player.position, toFloor(game.balls[0].at));
        game.phase = 'aim';
        game.phaseUntil = now + between(...AIM_MS);
      }
      return;
    }
    player.isStepping = false;
    if (game.phase === 'aim' || game.phase === 'strike') player.facing = faceTowards(player.position, toFloor(game.balls[0].at));
    if (game.phase === 'aim' && now >= game.phaseUntil) {
      game.phase = 'strike';
      game.phaseUntil = now + STRIKE_MS;
    } else if (game.phase === 'strike' && now >= game.phaseUntil && game.aim) {
      game.balls[0].velocity = scale(game.aim, game.speed);
      game.strikeFrom = { ...game.balls[0].at };
      game.isBreak = false;
      game.struckAt = now;
      game.phase = 'rolling';
    }
  });
};

// --- Drawing --------------------------------------------------------------------------------------

const corner = (x: number, y: number) => projectRaisedToImagePx({ x, y }, POOL_TABLE.heightM);

// The cloth, laid over the art's own (which has balls painted on it), and the six pockets.
export const POOL_ART = {
  cloth: [corner(POOL_TABLE.x0, POOL_TABLE.y0), corner(POOL_TABLE.x1, POOL_TABLE.y0), corner(POOL_TABLE.x1, POOL_TABLE.y1), corner(POOL_TABLE.x0, POOL_TABLE.y1)],
  pockets: POCKETS.map((pocket) => projectRaisedToImagePx(toFloor(pocket), POOL_TABLE.heightM)),
  depthAt: { x: MID_X, y: POOL_TABLE.y0 },
} as const;

export const poolBallsAt = (game: Billiards) =>
  game.balls.map((ball) => (ball.isPotted ? undefined : projectRaisedToImagePx(toFloor(ball.at), POOL_TABLE.heightM + BALL_RADIUS_M)));

const CUE_LENGTH_M = 1.45;
const CUE_RISE_M = 0.14;
const BRIDGE_M = 0.27;
const REACH_M = 0.5;
const CUE_HELD_AT_M = 0.95;

// The shooter's cue, tip near the cue ball: drawn back and forth while aiming, through the ball on the
// strike, then held still on the follow-through.
export const cueOf = (game: Billiards, now: number, isReducedMotion: boolean) => {
  if (isReducedMotion || !game.aim || !game.shooter) return undefined;
  const sinceStrike = now - game.struckAt;
  let gap: number;
  if (game.phase === 'aim') gap = 0.09 + 0.07 * Math.sin(now / 160);
  else if (game.phase === 'strike') gap = 0.18 * ((game.phaseUntil - now) / STRIKE_MS) ** 2;
  else if (game.phase === 'rolling' && sinceStrike < FOLLOW_MS) gap = -0.06;
  else return undefined;
  const cue = game.phase === 'rolling' && game.strikeFrom ? game.strikeFrom : game.balls[0].at;
  const tip = sub(cue, scale(game.aim, BALL_RADIUS_M + gap));
  const butt = sub(tip, scale(game.aim, CUE_LENGTH_M));
  const tipHeight = POOL_TABLE.heightM + BALL_RADIUS_M;
  const grip = sub(tip, scale(game.aim, CUE_LENGTH_M * 0.6));
  // The bridge hand stays put on the cloth while the cue slides through it; the back hand holds the cue
  // just behind the shooter.
  const standAt = game.standAt ? { u: game.standAt.x - POOL_TABLE.x0, v: game.standAt.y - POOL_TABLE.y0 } : cue;
  // Within arm's reach of the shooter, however far the cue ball is from the rail.
  const bridge = sub(cue, scale(game.aim, Math.max(BRIDGE_M, length(sub(standAt, cue)) - REACH_M)));
  const backFromTip = length(sub(standAt, tip)) + 0.12;
  return {
    shooter: game.shooter,
    tip: projectRaisedToImagePx(toFloor(tip), tipHeight),
    grip: projectRaisedToImagePx(toFloor(grip), tipHeight + CUE_RISE_M * 0.6),
    butt: projectRaisedToImagePx(toFloor(butt), tipHeight + CUE_RISE_M),
    bridge: projectRaisedToImagePx(toFloor(bridge), tipHeight),
    backHand: projectRaisedToImagePx(toFloor(sub(tip, scale(game.aim, backFromTip))), tipHeight + (CUE_RISE_M * backFromTip) / CUE_LENGTH_M),
  };
};

export type AimedCue = NonNullable<ReturnType<typeof cueOf>>;

// Where the shooter's shoulders are on the leaning frames, in sprite pixels: the front arm reaches to the
// bridge, the back arm to the grip.
const SHOULDERS_PX: Record<Facing, readonly [readonly [number, number], readonly [number, number]]> = {
  right: [[19, 16], [16, 16]],
  left: [[13, 16], [16, 16]],
  down: [[11, 17], [21, 17]],
  up: [[21, 16], [11, 16]],
};
const SPRITE_FRAME_PX = 32;
const SPRITE_FEET_ROW = 30;

export const shooterArms = (walker: Walker, aimed: AimedCue) => {
  const feet = projectRaisedToImagePx(walker.position, 0);
  const shoulder = ([column, row]: readonly [number, number]) => ({
    x: feet.x + (column - SPRITE_FRAME_PX / 2 + 0.5) * SPRITE_SCALE,
    y: feet.y - (SPRITE_FEET_ROW - row) * SPRITE_SCALE,
  });
  const [front, back] = SHOULDERS_PX[walker.facing];
  return { front: { shoulder: shoulder(front), hand: aimed.bridge }, back: { shoulder: shoulder(back), hand: aimed.backHand } };
};

// The team's sleeves and skin, taken from their sprites, for the arms drawn reaching to the cue.
export const ARM_EDGE = '#1e1a26';
export const ARM_COLOURS: Record<AvatarId, { sleeve: string; skin: string }> = {
  t01: { sleeve: '#f2f2f6', skin: '#f2cca6' },
  t02: { sleeve: '#6a6e78', skin: '#d8a272' },
  t03: { sleeve: '#34aa5c', skin: '#f2cca6' },
  t04: { sleeve: '#b2c6b0', skin: '#f2cca6' },
  t05: { sleeve: '#627842', skin: '#f2cca6' },
  t06: { sleeve: '#627842', skin: '#d8a272' },
  t07: { sleeve: '#2e2e3a', skin: '#f2cca6' },
  t08: { sleeve: '#2e2e3a', skin: '#f2cca6' },
  t09: { sleeve: '#2e2e3a', skin: '#d8a272' },
  t10: { sleeve: '#2e2e3a', skin: '#d8a272' },
  t11: { sleeve: '#2e2e3a', skin: '#d8a272' },
  t12: { sleeve: '#eee8d6', skin: '#d8a272' },
  t13: { sleeve: '#f2f2f6', skin: '#f2cca6' },
  t14: { sleeve: '#f2f2f6', skin: '#f2cca6' },
  t15: { sleeve: '#2e2e3a', skin: '#d8a272' },
  t16: { sleeve: '#2e2e3a', skin: '#d8a272' },
  t17: { sleeve: '#cce8c8', skin: '#f2cca6' },
};

// The shooter leans over the rail: one frame per facing (down, left, right, up), one row per avatar.
export const LEAN_SHEET = { src: '/assets/avatars/billiards-lean.png', columns: 4 } as const;

// The table (rails and all) hides the part of anyone behind it that is lower than the rail top: for
// each column of their sprite, follow the line of sight towards the viewer and see where it meets the
// table. Returns a clip-path for their sprite, or nothing when the table hides none of them.
const RAIL_M = 0.15;
const RAIL_TOP_M = 0.87;
const CLIP_COLUMNS = 16;

const hiddenBelowM = (feet: FloorPoint, offsetPx: number, isBehind: boolean) => {
  const sideways = imagePxToMeters(offsetPx) / 2;
  const x = feet.x + sideways;
  const y = feet.y - sideways;
  const enter = Math.max(POOL_TABLE.x0 - RAIL_M - x, POOL_TABLE.y0 - RAIL_M - y);
  const leave = Math.min(POOL_TABLE.x1 + RAIL_M - x, POOL_TABLE.y1 + RAIL_M - y);
  if (enter > leave || leave < 0) return 0;
  // The flat sprite's edge can reach under the table: hidden if they stand behind it, not if in front.
  if (enter <= 0) return isBehind ? RAIL_TOP_M : 0;
  return Math.max(RAIL_TOP_M - enter, 0);
};

export const tableClipPath = (feet: FloorPoint, liftM: number) => {
  const isBehind = hiddenBelowM(feet, 0, false) > 0;
  const edges = Array.from({ length: CLIP_COLUMNS + 1 }, (_, i) => {
    const column = (i * SPRITE_FRAME_PX) / CLIP_COLUMNS;
    const hidden = Math.max(0, hiddenBelowM(feet, (column - SPRITE_FRAME_PX / 2) * SPRITE_SCALE, isBehind) - liftM);
    const row = SPRITE_FEET_ROW - hidden / imagePxToMeters(SPRITE_SCALE);
    const y = hidden === 0 ? 100 : Math.min(100, Math.max(0, (row / SPRITE_FRAME_PX) * 100));
    return { x: (column / SPRITE_FRAME_PX) * 100, y, hidden };
  });
  if (edges.every(({ hidden }) => hidden === 0)) return undefined;
  const cut = edges.reverse().map(({ x, y }) => `${x.toFixed(1)}% ${y.toFixed(1)}%`);
  return `polygon(0% 0%, 100% 0%, ${cut.join(', ')})`;
};

// Everyone else holds their cue upright beside them.
export const restingCueOf = (walker: Walker) => {
  const foot = { x: walker.position.x + 0.12, y: walker.position.y - 0.12 };
  // Behind the table, the cue stops where the table hides it, like its holder.
  const hidden = hiddenBelowM(foot, 0, hiddenBelowM(walker.position, 0, false) > 0);
  return { bottom: projectRaisedToImagePx(foot, Math.max(0.02, hidden)), top: projectRaisedToImagePx(foot, CUE_HELD_AT_M + 0.55), grip: projectRaisedToImagePx(foot, CUE_HELD_AT_M) };
};
