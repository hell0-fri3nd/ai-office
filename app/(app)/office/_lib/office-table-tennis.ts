import { SPRITE_SCALE } from './avatars';
import { projectRaisedToImagePx } from './floor-plan';

import type { AvatarId } from './avatars';
import type { FloorPoint } from './floor-plan';
import type { Walker } from './office-life';

// The table-tennis table in the rest area (the floor art's second dark table, re-topped here) and the
// rallies played on it. Two players stand at the short ends; one player alone bounces the ball on the
// paddle until someone joins.

// Measured on the floor image: the playing surface, its height, and the net across the middle.
export const TABLE = { x0: 26.87, x1: 28.0, y0: 6.2, y1: 8.4, heightM: 0.85 } as const;
const NET_Y = (TABLE.y0 + TABLE.y1) / 2;
const NET_HEIGHT_M = 0.15;
const NET_OVERHANG_M = 0.08;
const MID_X = (TABLE.x0 + TABLE.x1) / 2;
const TOP_BLEED_M = 0.05;

export const TABLE_TENNIS_GROUP = 'table-tennis';
// Where each player stands: behind the far end facing the viewer, and in front of the near end facing away.
export const TABLE_TENNIS_ENDS = {
  far: { x: MID_X, y: TABLE.y0 - 0.6 },
  near: { x: MID_X, y: TABLE.y1 + 0.6 },
} as const;

export const TABLE_COLOURS = { top: '#2c5d8c', line: '#f2f2ee', net: 'rgba(24, 28, 36, 0.7)', tape: '#f2f2ee', post: '#2a2a30' } as const;
export const TABLE_PADDLE = { face: '#c8322c', edge: '#7a1a16', handle: '#b07a46' } as const;
export const TABLE_BALL_COLOUR = '#fbfaf3';

const corner = (x: number, y: number, heightM: number) => projectRaisedToImagePx({ x, y }, heightM);

// The playing surface, its centre line and the net, in floor-image pixels.
export const TABLE_ART = {
  // A little wider than the playing area, so none of the old felt shows at the edges.
  top: [
    corner(TABLE.x0 - TOP_BLEED_M, TABLE.y0 - TOP_BLEED_M, TABLE.heightM),
    corner(TABLE.x1 + TOP_BLEED_M, TABLE.y0 - TOP_BLEED_M, TABLE.heightM),
    corner(TABLE.x1 + TOP_BLEED_M, TABLE.y1 + TOP_BLEED_M, TABLE.heightM),
    corner(TABLE.x0 - TOP_BLEED_M, TABLE.y1 + TOP_BLEED_M, TABLE.heightM),
  ],
  centreLine: [corner(MID_X, TABLE.y0, TABLE.heightM), corner(MID_X, TABLE.y1, TABLE.heightM)],
  net: [
    corner(TABLE.x0 - NET_OVERHANG_M, NET_Y, TABLE.heightM),
    corner(TABLE.x1 + NET_OVERHANG_M, NET_Y, TABLE.heightM),
    corner(TABLE.x1 + NET_OVERHANG_M, NET_Y, TABLE.heightM + NET_HEIGHT_M),
    corner(TABLE.x0 - NET_OVERHANG_M, NET_Y, TABLE.heightM + NET_HEIGHT_M),
  ],
  tape: [corner(TABLE.x0 - NET_OVERHANG_M, NET_Y, TABLE.heightM + NET_HEIGHT_M), corner(TABLE.x1 + NET_OVERHANG_M, NET_Y, TABLE.heightM + NET_HEIGHT_M)],
  // Sorting depths: the top sits just behind the far end, so the far player stays behind it.
  topDepthAt: { x: MID_X, y: TABLE.y0 - 0.15 },
  netDepthAt: { x: MID_X, y: NET_Y },
} as const;

export const isPlayingTableTennis = (walker: Walker) => walker.spot.activity === 'table-tennis' && !walker.isWalking;

// The paddle in the sprite's own pixels (32 × 32 frame, feet on row 30), held in the viewer-right hand.
export const PADDLE_SIZE_PX = { width: 3, height: 3 } as const;
const POSES = {
  ready: { x: 24, y: 11 },
  back: { x: 25.5, y: 11.5 },
  contact: { x: 23, y: 10.5 },
  follow: { x: 20, y: 9.5 },
} as const;
const FRAME_CENTRE_X = 16;
const FEET_ROW = 30;

// Where the ball meets the paddle, relative to the player's feet: the paddle's centre in the ready pose,
// moved onto the floor grid (screen-right is +x and −y in equal parts) and lifted to its height.
const CONTACT_SHIFT_M = ((POSES.ready.x + PADDLE_SIZE_PX.width / 2 - FRAME_CENTRE_X) * SPRITE_SCALE) / (2 * 29.8);
const CONTACT_HEIGHT_M = ((FEET_ROW - POSES.ready.y - PADDLE_SIZE_PX.height / 2) * SPRITE_SCALE) / 29.8;

const contactFrom = (feet: FloorPoint): FloorPoint => ({ x: feet.x + CONTACT_SHIFT_M, y: feet.y - CONTACT_SHIFT_M });
const feetFor = (contact: FloorPoint): FloorPoint => ({ x: contact.x - CONTACT_SHIFT_M, y: contact.y + CONTACT_SHIFT_M });

// A ball flight: points the ball passes through, at set times. Between two points it flies a parabola
// under gravity, so it slows on the way up and speeds up on the way down, like a real ball.
type Key = { at: FloorPoint; heightM: number; t: number };
// strikeAt: when the hitter's paddle meets the ball (after the toss, on a serve).
type Flight = { keys: Key[]; strikeAt: number; hitter?: AvatarId; receiver?: AvatarId; isMiss: boolean };

export type TableTennis = {
  flight?: Flight;
  swings: Map<AvatarId, number>;
  // Shots left in this rally before someone misses.
  rallyLeft: number;
  nextServeAt: number;
  targets: Map<AvatarId, FloorPoint>;
};

const GRAVITY = 9.8;
const PLAYER_SPEED_M_PER_S = 2.4;
const SWING_LEAD_MS = 220;
const SWING_HIT_MS = 110;
const SWING_FOLLOW_MS = 320;
const POINT_PAUSE_MS = 1400;
const KEEPY_UP_MS = 620;
const KEEPY_UP_RISE_M = 0.35;

const between = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const startTableTennis = (): TableTennis => ({ swings: new Map(), rallyLeft: 0, nextServeAt: 0, targets: new Map() });

const endOf = (walker: Walker): 'far' | 'near' => (walker.spot.at.y < NET_Y ? 'far' : 'near');
// +1 when the ball travels towards the viewer.
const towards = (end: 'far' | 'near') => (end === 'far' ? 1 : -1);

// A spot on the receiver's half of the table, kept off the very edges and well clear of the net.
const bounceOn = (end: 'far' | 'near'): FloorPoint => ({
  x: between(TABLE.x0 + 0.15, TABLE.x1 - 0.15),
  y: NET_Y + (end === 'near' ? 1 : -1) * between(0.35, 0.95),
});

// Where the receiver will meet it: near the bounce's line, at their end.
const contactAt = (end: 'far' | 'near', bounce: FloorPoint): FloorPoint =>
  contactFrom({ x: clamp(bounce.x + between(-0.15, 0.15) - CONTACT_SHIFT_M, TABLE.x0 - 0.2, TABLE.x1 + 0.2), y: TABLE_TENNIS_ENDS[end].y });

const rally = (from: Key, hitter: Walker, receiver: Walker, isMiss: boolean): Flight => {
  const end = endOf(receiver);
  const t1 = from.t + between(420, 540);
  if (!isMiss) {
    const bounce = bounceOn(end);
    const contact = contactAt(end, bounce);
    return {
      hitter: hitter.id,
      receiver: receiver.id,
      isMiss,
      strikeAt: from.t,
      keys: [from, { at: bounce, heightM: TABLE.heightM, t: t1 }, { at: contact, heightM: CONTACT_HEIGHT_M, t: t1 + between(280, 360) }],
    };
  }
  // A miss: into the net and down on the hitter's side, or long past the end onto the floor.
  if (Math.random() < 0.4) {
    const x = between(TABLE.x0 + 0.1, TABLE.x1 - 0.1);
    const back = -towards(endOf(hitter)) * 0.2;
    return {
      hitter: hitter.id,
      isMiss,
      strikeAt: from.t,
      keys: [
        from,
        { at: { x, y: NET_Y + back * 0.15 }, heightM: TABLE.heightM + NET_HEIGHT_M * 0.7, t: from.t + 320 },
        { at: { x, y: NET_Y + back }, heightM: TABLE.heightM, t: from.t + 560 },
        { at: { x, y: NET_Y + back * 1.6 }, heightM: TABLE.heightM, t: from.t + 700 },
      ],
    };
  }
  const x = clamp(from.at.x + between(-0.4, 0.4), TABLE.x0 - 0.3, TABLE.x1 + 0.3);
  const lands = { x, y: (end === 'near' ? TABLE.y1 : TABLE.y0) + towards(endOf(hitter)) * between(0.4, 0.9) };
  const step = towards(endOf(hitter));
  return {
    hitter: hitter.id,
    isMiss,
    strikeAt: from.t,
    keys: [
      from,
      { at: lands, heightM: 0, t: from.t + 640 },
      { at: { x, y: lands.y + step * 0.5 }, heightM: 0, t: from.t + 960 },
      { at: { x, y: lands.y + step * 0.75 }, heightM: 0, t: from.t + 1140 },
    ],
  };
};

// A serve: the ball is tossed up, struck, bounces once on the server's own half, then on the other.
const serve = (server: Walker, receiver: Walker, now: number): Flight => {
  const start = contactFrom(server.position);
  const tossAt = now + 560;
  const ownHalf = { x: clamp(start.x - CONTACT_SHIFT_M, TABLE.x0 + 0.2, TABLE.x1 - 0.2), y: NET_Y - towards(endOf(server)) * between(0.5, 0.8) };
  const end = endOf(receiver);
  const bounce = bounceOn(end);
  const contact = contactAt(end, bounce);
  return {
    hitter: server.id,
    receiver: receiver.id,
    isMiss: false,
    strikeAt: tossAt,
    keys: [
      { at: start, heightM: CONTACT_HEIGHT_M - 0.1, t: now },
      { at: start, heightM: CONTACT_HEIGHT_M, t: tossAt },
      { at: ownHalf, heightM: TABLE.heightM, t: tossAt + 260 },
      { at: bounce, heightM: TABLE.heightM, t: tossAt + 640 },
      { at: contact, heightM: CONTACT_HEIGHT_M, t: tossAt + 940 },
    ],
  };
};

const lastKey = (flight: Flight) => flight.keys[flight.keys.length - 1];

// The ball's place at a time: a parabola between the two keys around it.
const flightAt = (flight: Flight, now: number): { at: FloorPoint; heightM: number } => {
  const { keys } = flight;
  const next = keys.findIndex((key) => key.t >= now);
  if (next <= 0) return next === 0 ? keys[0] : lastKey(flight);
  const a = keys[next - 1];
  const b = keys[next];
  const span = (b.t - a.t) / 1000;
  const t = (now - a.t) / 1000;
  const u = span > 0 ? t / span : 1;
  const climb = (b.heightM - a.heightM + (GRAVITY * span * span) / 2) / Math.max(span, 0.001);
  return {
    at: { x: a.at.x + (b.at.x - a.at.x) * u, y: a.at.y + (b.at.y - a.at.y) * u },
    heightM: a.heightM + climb * t - (GRAVITY * t * t) / 2,
  };
};

// Players slide sideways to where they will meet the ball; a step at a time, like the walk.
const moveTowards = (walker: Walker, target: FloorPoint, elapsedMs: number) => {
  const dx = target.x - walker.position.x;
  const dy = target.y - walker.position.y;
  const distance = Math.hypot(dx, dy);
  const reach = (PLAYER_SPEED_M_PER_S * elapsedMs) / 1000;
  walker.isStepping = distance > 0.02;
  if (!walker.isStepping) return;
  const step = Math.min(1, reach / distance);
  walker.position = { x: walker.position.x + dx * step, y: walker.position.y + dy * step };
  walker.stride += Math.min(distance, reach);
};

export const stepTableTennis = (table: TableTennis, crowd: readonly Walker[], now: number, elapsedMs: number, isReducedMotion: boolean) => {
  crowd.forEach((walker) => {
    if (walker.spot.activity !== 'table-tennis' || walker.isWalking) table.targets.delete(walker.id);
  });
  const players = crowd.filter(isPlayingTableTennis);
  if (players.length < 2 || isReducedMotion) {
    table.flight = undefined;
    players.forEach((player) => (player.isStepping = false));
    return;
  }
  const [far, near] = [...players].sort((a, b) => a.spot.at.y - b.spot.at.y);
  const flight = table.flight;

  const startServe = () => {
    const server = Math.random() < 0.5 ? far : near;
    table.rallyLeft = Math.round(between(3, 12));
    table.nextServeAt = 0;
    table.flight = serve(server, server === far ? near : far, now);
  };

  if (!flight) startServe();
  else if (now >= lastKey(flight).t && !flight.isMiss && flight.receiver) {
    // The receiver strikes the ball where it reached them, and sends it back.
    const hitter = flight.receiver === far.id ? far : near;
    const receiver = hitter === far ? near : far;
    table.rallyLeft -= 1;
    table.flight = rally(lastKey(flight), hitter, receiver, table.rallyLeft <= 0);
  } else if (now >= lastKey(flight).t) {
    // The point is over: the ball lies where it stopped for a moment, then the next serve.
    if (table.nextServeAt === 0) table.nextServeAt = now + POINT_PAUSE_MS;
    else if (now >= table.nextServeAt) startServe();
  }

  const current = table.flight;
  if (current?.hitter && now >= current.strikeAt && table.swings.get(current.hitter) !== current.strikeAt) table.swings.set(current.hitter, current.strikeAt);

  [far, near].forEach((player) => {
    const end = endOf(player);
    const home = TABLE_TENNIS_ENDS[end];
    const goal = current && current.receiver === player.id && !current.isMiss ? feetFor(lastKey(current).at) : { x: home.x, y: home.y };
    table.targets.set(player.id, goal);
    moveTowards(player, goal, elapsedMs);
  });
};

export const tableTennisBall = (table: TableTennis, now: number) => {
  if (!table.flight) return undefined;
  return flightAt(table.flight, now);
};

// One player alone keeps the ball bouncing on the paddle.
export const keepyUpBall = (crowd: readonly Walker[], now: number, isReducedMotion: boolean) => {
  const players = crowd.filter(isPlayingTableTennis);
  if (players.length !== 1 || isReducedMotion) return undefined;
  const phase = (now % KEEPY_UP_MS) / KEEPY_UP_MS;
  return { at: contactFrom(players[0].position), heightM: CONTACT_HEIGHT_M + 4 * KEEPY_UP_RISE_M * phase * (1 - phase) };
};

// Whether the ball is over the table, so its shadow falls on the top instead of the floor.
export const isOverTable = ({ x, y }: FloorPoint) => x >= TABLE.x0 && x <= TABLE.x1 && y >= TABLE.y0 && y <= TABLE.y1;
export const TABLE_HEIGHT_M = TABLE.heightM;

// The paddle's place in the sprite frame: ready, drawn back as the ball comes, the strike, the follow-through.
export const tablePaddleAt = (table: TableTennis, walker: Walker, now: number, isReducedMotion: boolean) => {
  let pose: { x: number; y: number } = POSES.ready;
  const flight = table.flight;
  const swing = table.swings.get(walker.id);
  if (!isReducedMotion) {
    const arrives = flight && flight.receiver === walker.id && !flight.isMiss ? lastKey(flight).t : undefined;
    if (arrives && now > arrives - SWING_LEAD_MS) pose = POSES.back;
    else if (swing && now - swing < SWING_HIT_MS) pose = POSES.contact;
    else if (swing && now - swing < SWING_FOLLOW_MS) pose = POSES.follow;
  }
  return pose;
};
