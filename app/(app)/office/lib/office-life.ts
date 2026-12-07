import { AVATAR_IDS, FACING_ROW, SEATED_ROWS, SPRITE_SCALE } from './avatars';

import { imagePxToFloor, imagePxToMeters } from './floor-plan';
import { SEATS } from './office-seats';
import { DARTS_GROUP, DARTS_SPOTS } from './office-darts';
import { BILLIARDS_GROUP, BILLIARDS_SPOTS } from './office-billiards';
import { TABLE_TENNIS_ENDS, TABLE_TENNIS_GROUP } from './office-table-tennis';
import { walkInRoom } from './office-walk';

import type { AvatarId, Facing } from './avatars';
import type { FloorPoint } from './floor-plan';
import type { Seat, SeatKind } from './office-seats';
import type { RoomId } from './office-walk';

// Everyone on the team wanders the office: each picks a random activity, walks there along the
// corridor, stays a while, then picks again. Any avatar can do any activity.

export type ActivityId =
  | 'working'
  | 'coffee'
  | 'eating'
  | 'pickleball'
  | 'ps5'
  | 'billiards'
  | 'table-tennis'
  | 'darts'
  | 'arcade'
  | 'smoking'
  | 'lounge';

// How people move between rooms. A zone has one lane inside it that leads out to the corridor.
// A 'y' lane runs along x at that y; an 'x' lane runs along y at that x.
type ZoneId = 'soc' | 'cafeteria' | 'rest-west' | 'rest-east' | 'smoking' | 'courts';
type Lane = { axis: 'x' | 'y'; at: number; doorX: number };

const ZONE_LANES = {
  soc: { axis: 'x', at: 12.9, doorX: 12.9 },
  cafeteria: { axis: 'y', at: 12.9, doorX: 6.7 },
  'rest-west': { axis: 'x', at: 17.6, doorX: 17.6 },
  'rest-east': { axis: 'x', at: 25.0, doorX: 25.0 },
  smoking: { axis: 'x', at: 22.6, doorX: 22.6 },
  courts: { axis: 'y', at: 16.8, doorX: 16.0 },
} as const satisfies Record<ZoneId, Lane>;

// The main corridor between the back and front halves of the floor (y 14.4–16.2).
const CORRIDOR_Y = 15.3;
const CORRIDOR_SPREAD_M = 0.8;

// The corridor's walls: the back rooms open off y 14.4, the office and the courts off y 16.2.
const BACK_WALL_Y = 14.4;
const FRONT_WALL_Y = 16.2;
const FRONT_ZONES: readonly ZoneId[] = ['soc', 'courts'];

// Where each room's lane meets the corridor wall: everyone going in or out passes this point.
// The smoking room's glass front stands on the corridor wall, so its door is the corridor door.
export const DOOR_POINTS = (Object.keys(ZONE_LANES) as ZoneId[]).map((zone) => ({
  id: zone,
  at: { x: ZONE_LANES[zone].doorX, y: FRONT_ZONES.includes(zone) ? FRONT_WALL_Y : BACK_WALL_Y },
}));

export type Spot = {
  id: string;
  activity: ActivityId;
  zone: ZoneId;
  at: FloorPoint;
  facing: Facing;
  // Steps out to open floor before the walk on, so nobody walks through their own desk.
  approach?: readonly FloorPoint[];
  // Side-to-side steps while playing, in metres along y.
  shuffle?: number;
  // Places that share a game, like the four on one pickleball court. A newcomer joins the busiest one.
  group?: string;
  // Set on seats: how far up to draw a seated person, in metres, so the hips land on the seat.
  lift?: number;
  // Set on seats with a desk or table in front: where a cup stands when put down, in floor-image
  // pixels (its bottom middle), and the floor point under it for the depth order.
  tableTop?: { px: { x: number; y: number }; under: FloorPoint };
};

export const ACTIVITY_LABEL = {
  working: 'Working',
  coffee: 'Getting coffee',
  eating: 'Eating in the pantry',
  pickleball: 'Playing pickleball',
  ps5: 'Playing PS5',
  billiards: 'Playing billiards',
  'table-tennis': 'Playing table tennis',
  darts: 'Playing darts',
  arcade: 'Playing arcade games',
  smoking: 'On a smoke break',
  lounge: 'Resting in the lounge',
} as const satisfies Record<ActivityId, string>;

// How long a visit lasts, in seconds: [shortest, longest].
const ACTIVITY_SECONDS = {
  working: [45, 100],
  coffee: [12, 25],
  eating: [30, 60],
  pickleball: [60, 120],
  ps5: [30, 70],
  billiards: [30, 60],
  'table-tennis': [40, 80],
  darts: [60, 120],
  arcade: [20, 45],
  smoking: [15, 30],
  lounge: [20, 45],
} as const satisfies Record<ActivityId, readonly [number, number]>;

const SEAT_USE = {
  desk: { activity: 'working', zone: 'soc' },
  cubicle: { activity: 'working', zone: 'soc' },
  table: { activity: 'eating', zone: 'cafeteria' },
  booth: { activity: 'eating', zone: 'cafeteria' },
  bar: { activity: 'eating', zone: 'cafeteria' },
  ps5: { activity: 'ps5', zone: 'rest-east' },
  'rest-sofa': { activity: 'lounge', zone: 'rest-west' },
  'cafeteria-sofa': { activity: 'lounge', zone: 'cafeteria' },
  'lounge-sofa': { activity: 'lounge', zone: 'rest' },
  pouf: { activity: 'lounge', zone: 'rest' },
  'cafeteria-pouf': { activity: 'lounge', zone: 'cafeteria' },
  'high-stool': { activity: 'lounge', zone: 'rest' },
  'arcade-stool': { activity: 'arcade', zone: 'rest-east' },
  'counter-stool': { activity: 'lounge', zone: 'rest-east' },
} as const satisfies Record<SeatKind, { activity: ActivityId; zone: ZoneId | 'rest' }>;

// The gaming room spans both rest lanes: a seat there is reached from the nearer one.
const REST_SPLIT_X = (ZONE_LANES['rest-west'].at + ZONE_LANES['rest-east'].at) / 2;
const zoneFor = (zone: ZoneId | 'rest', at: FloorPoint): ZoneId =>
  zone !== 'rest' ? zone : at.x < REST_SPLIT_X ? 'rest-west' : 'rest-east';

// Sprite pixels from a seated person's hips down to the frame's anchor. Facing the viewer the shins hang
// to the floor in front of the seat, so the feet stand on the floor instead of on the cushion.
const HIP_TO_ANCHOR_PX = { down: 7.5, up: 4, left: 5, right: 5 } as const satisfies Record<Facing, number>;
// Steps out of a desk chair, away from the desk.
const AISLE_STEP_M = 0.8;

const SOFA_STEP_M = 0.6;
const SEATS_FACING_OPEN_FLOOR: readonly SeatKind[] = ['rest-sofa', 'cafeteria-sofa', 'lounge-sofa', 'pouf', 'cafeteria-pouf'];
const FACING_STEP = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
} as const satisfies Record<Facing, FloorPoint>;

// The cubicles open towards the desks: out through the opening, then onto the aisle between the first desk rows.
const CUBICLE_OPENING_M = 0.8;
const CUBICLE_AISLE = { x: 3.3, y: 23.3 };

const approachFor = (seat: Seat, at: FloorPoint): FloorPoint[] | undefined => {
  if (seat.kind === 'cubicle') return [{ x: at.x + CUBICLE_OPENING_M, y: at.y + CUBICLE_OPENING_M }, CUBICLE_AISLE];
  if (seat.aisle) return [{ x: at.x, y: at.y + seat.aisle * AISLE_STEP_M }];
  // Sofas and poufs face open floor: people step forward, not out over the back. The grey rest sofa's
  // sitters are drawn turned to the side, so it opens the other way.
  if (SEATS_FACING_OPEN_FLOOR.includes(seat.kind)) {
    const { x, y } = FACING_STEP[seat.kind === 'rest-sofa' ? 'right' : seat.facing];
    return [{ x: at.x + x * SOFA_STEP_M, y: at.y + y * SOFA_STEP_M }];
  }
  return undefined;
};

// Where someone puts their cup down, read off the floor art: the cup's bottom middle in floor-image pixels
// from the seat's hip. By seat kind and facing, with a few seats of their own.
type Px = { x: number; y: number };
const CUP_BY_KIND: Partial<Record<`${SeatKind}:${Facing}`, Px>> = {
  'desk:left': { x: -14, y: 8 },
  'desk:right': { x: 15, y: 10 },
  'cubicle:left': { x: -15, y: -3 },
  'bar:up': { x: 5, y: -23 },
  'counter-stool:right': { x: 9, y: 6 },
  'table:left': { x: -15, y: 1 },
  'table:right': { x: 15, y: 1 },
};
const CUP_BY_SEAT: Record<string, Px> = {
  'booth-1': { x: -2, y: 13 },
  'booth-2': { x: -20, y: 0 },
  'high-stool-1': { x: 18, y: -14 },
  'high-stool-2': { x: 18, y: 3 },
  'high-stool-3': { x: 16, y: -8 },
  'high-stool-4': { x: -18, y: -8 },
};
// The round cafeteria tabletops, measured from the floor art: the middle of each white top and its half
// size. A cup goes on the nearest one, partway from the middle towards the chair, and stays on the top.
const CAFETERIA_TOPS_PX = [
  { x: 1037, y: 224 },
  { x: 906, y: 248 },
  { x: 1132, y: 272 },
  { x: 1001, y: 290 },
  { x: 1114, y: 335 },
  { x: 1007, y: 403 },
];
const TOP_HALF_PX = { x: 13, y: 4 };
const TOWARDS_CHAIR = 0.45;

const onCafeteriaTop = (seat: Seat): Px | undefined => {
  const [top] = [...CAFETERIA_TOPS_PX].sort((a, b) => Math.hypot(a.x - seat.hip.x, a.y - seat.hip.y) - Math.hypot(b.x - seat.hip.x, b.y - seat.hip.y));
  if (!top || Math.hypot(top.x - seat.hip.x, top.y - seat.hip.y) > 60) return undefined;
  const clamp = (value: number, half: number) => Math.max(-half, Math.min(half, value));
  return {
    x: top.x + clamp((seat.hip.x - top.x) * TOWARDS_CHAIR, TOP_HALF_PX.x) - seat.hip.x,
    y: top.y + clamp((seat.hip.y - top.y) * TOWARDS_CHAIR, TOP_HALF_PX.y) - seat.hip.y,
  };
};

const tableTopFor = (seat: Seat): Spot['tableTop'] => {
  const offset =
    CUP_BY_SEAT[seat.id] ?? (seat.kind === 'table' ? onCafeteriaTop(seat) : undefined) ?? CUP_BY_KIND[`${seat.kind}:${seat.facing}`];
  if (!offset) return undefined;
  const px = { x: Math.round(seat.hip.x + offset.x), y: Math.round(seat.hip.y + offset.y) };
  // The floor under the cup, about as far down as the seat is high: it sets which way round it draws.
  return { px, under: imagePxToFloor({ x: px.x, y: px.y + seat.seatPx }) };
};

const seatSpots: Spot[] = SEATS.map((seat) => {
  const at = imagePxToFloor({ x: seat.hip.x, y: seat.hip.y + seat.seatPx });
  const anchorPx = HIP_TO_ANCHOR_PX[seat.facing] * SPRITE_SCALE;
  const { activity, zone } = SEAT_USE[seat.kind];
  return {
    id: seat.id,
    activity,
    zone: zoneFor(zone, at),
    at,
    facing: seat.facing,
    approach: approachFor(seat, at),
    lift: imagePxToMeters(seat.seatPx - anchorPx),
    tableTop: tableTopFor(seat),
  };
});

const spot = (
  id: string,
  activity: ActivityId,
  zone: ZoneId,
  x: number,
  y: number,
  facing: Facing,
  extra: Partial<Spot> = {},
): Spot => ({ id, activity, zone, at: { x, y }, facing, ...extra });

const COURT_ROWS = [18.3, 21.3, 25.0, 28.3];

// Where players walk on and off a court. During a game the match in office-pickleball moves them.
const COURT_SPLIT_Y = 23.2;
const courtSpots: Spot[] = COURT_ROWS.flatMap((y) => {
  const group = y < COURT_SPLIT_Y ? 'court-a' : 'court-b';
  return [
    spot(`court-${y}-w`, 'pickleball', 'courts', 20, y, 'right', { group }),
    spot(`court-${y}-e`, 'pickleball', 'courts', 26, y, 'left', { group }),
  ];
});

export const SPOTS: Spot[] = [
  ...seatSpots,
  ...courtSpots,
  spot('microwave', 'eating', 'cafeteria', 11.7, 1.3, 'up'),
  spot('coffee-counter-1', 'coffee', 'cafeteria', 3.0, 1.5, 'up'),
  spot('coffee-counter-2', 'coffee', 'cafeteria', 4.3, 1.5, 'up'),
  spot('coffee-machine-1', 'coffee', 'cafeteria', 6.8, 1.7, 'up'),
  spot('coffee-machine-2', 'coffee', 'cafeteria', 8.0, 1.7, 'up'),
  // Pool: players arrive on the near long side; during a game office-billiards walks them round the table.
  spot('pool-1', 'billiards', 'rest-west', BILLIARDS_SPOTS[0].x, BILLIARDS_SPOTS[0].y, 'up', { group: BILLIARDS_GROUP }),
  spot('pool-2', 'billiards', 'rest-west', BILLIARDS_SPOTS[1].x, BILLIARDS_SPOTS[1].y, 'up', { group: BILLIARDS_GROUP }),
  // Table tennis on the second table: one player at each short end.
  spot('table-tennis-far', 'table-tennis', 'rest-east', TABLE_TENNIS_ENDS.far.x, TABLE_TENNIS_ENDS.far.y, 'down', { group: TABLE_TENNIS_GROUP }),
  spot('table-tennis-near', 'table-tennis', 'rest-east', TABLE_TENNIS_ENDS.near.x, TABLE_TENNIS_ENDS.near.y, 'up', { group: TABLE_TENNIS_GROUP }),
  // Darts: one player at the throw line, the other waiting their turn. The game moves them from here.
  spot('darts-throw', 'darts', 'rest-east', DARTS_SPOTS.throw.x, DARTS_SPOTS.throw.y, 'up', { group: DARTS_GROUP }),
  spot('darts-wait', 'darts', 'rest-east', DARTS_SPOTS.wait.x, DARTS_SPOTS.wait.y, 'up', { group: DARTS_GROUP }),
  spot('smoking-1', 'smoking', 'smoking', 20.9, 12.4, 'down'),
  spot('smoking-2', 'smoking', 'smoking', 23.5, 11.3, 'down'),
  spot('smoking-3', 'smoking', 'smoking', 21.5, 12.8, 'down'),
];

// How often each activity is picked, relative to the others. It is an office: work comes up most.
const ACTIVITY_WEIGHT = {
  working: 3,
  coffee: 1,
  eating: 1,
  pickleball: 2,
  ps5: 1,
  billiards: 1,
  'table-tennis': 1,
  darts: 1,
  arcade: 1,
  smoking: 1,
  lounge: 1,
} as const satisfies Record<ActivityId, number>;

const ACTIVITIES = Object.keys(ACTIVITY_LABEL) as ActivityId[];

const pickOne = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

const pickWeighted = (activities: readonly ActivityId[]) => {
  const total = activities.reduce((sum, activity) => sum + ACTIVITY_WEIGHT[activity], 0);
  let roll = Math.random() * total;
  return activities.find((activity) => (roll -= ACTIVITY_WEIGHT[activity]) < 0) ?? activities[0];
};

const between = (min: number, max: number) => min + Math.random() * (max - min);

// A random activity (not the one just finished) that still has a free place, then a free place for it.
export const pickSpot = (taken: ReadonlySet<string>, current?: Spot) => {
  const free = SPOTS.filter((place) => !taken.has(place.id));
  const activities = ACTIVITIES.filter((activity) =>
    free.some((place) => place.activity === activity && place.activity !== current?.activity),
  );
  const activity = pickWeighted(activities.length > 0 ? activities : ACTIVITIES);
  const choices = free.filter((place) => place.activity === activity);
  if (choices.length === 0) return current ?? SPOTS[0];
  // Nobody plays alone: a newcomer joins the group that already has the most people in it.
  const busy = (place: Spot) => (place.group ? SPOTS.filter((other) => other.group === place.group && taken.has(other.id)).length : 0);
  const most = Math.max(...choices.map(busy));
  return pickOne(choices.filter((place) => busy(place) === most));
};

// After the coffee machine, people take their cup somewhere to sit and drink it: their desk, the rest area
// or a cafeteria seat. About half the time they sit near someone already there, otherwise on their own.
const DRINK_ACTIVITIES: readonly ActivityId[] = ['working', 'lounge', 'arcade', 'eating'];
const COMPANION_M = 2.5;
const COMPANY_CHANCE = 0.5;

const pickDrinkSpot = (taken: ReadonlySet<string>, current: Spot) => {
  const seats = SPOTS.filter((place) => !taken.has(place.id) && place.lift !== undefined && DRINK_ACTIVITIES.includes(place.activity));
  if (seats.length === 0) return pickSpot(taken, current);
  const occupied = SPOTS.filter((place) => taken.has(place.id) && place.id !== current.id);
  const nearSomeone = seats.filter((seat) =>
    occupied.some((other) => Math.hypot(other.at.x - seat.at.x, other.at.y - seat.at.y) <= COMPANION_M),
  );
  const alone = seats.filter((seat) => !nearSomeone.includes(seat));
  const wantsCompany = Math.random() < COMPANY_CHANCE;
  const pool = wantsCompany ? nearSomeone : alone;
  return pickOne(pool.length > 0 ? pool : seats);
};

export const stayMs = (activity: ActivityId) => {
  const [min, max] = ACTIVITY_SECONDS[activity];
  return between(min, max) * 1000;
};

const laneEntry = (lane: Lane, point: FloorPoint): FloorPoint =>
  lane.axis === 'x' ? { x: lane.at, y: point.y } : { x: point.x, y: lane.at };

// Rooms with furniture to walk round. The courts are open floor and the smoking room is one small box:
// both keep their straight lanes.
// The office keeps its aisle lanes too: its desks are drawn raised, so the grid can't see where they stand.
const ROOM_OF: Partial<Record<ZoneId, RoomId>> = {
  cafeteria: 'cafeteria',
  'rest-west': 'rest',
  'rest-east': 'rest',
};
// How far inside a room someone stands just before stepping through its door.
const DOOR_STEP_M = 0.2;

// From a spot to its room's door, round the furniture, and out to the corridor.
const stepsOut = (place: Spot) => [place.at, ...(place.approach ?? [])];

const wayOut = (place: Spot, corridorY: number): FloorPoint[] => {
  const lane = ZONE_LANES[place.zone];
  const steps = stepsOut(place);
  const start = steps[steps.length - 1];
  const room = ROOM_OF[place.zone];
  if (room) {
    const wallY = FRONT_ZONES.includes(place.zone) ? FRONT_WALL_Y : BACK_WALL_Y;
    const inside = { x: lane.doorX, y: wallY + (wallY === FRONT_WALL_Y ? DOOR_STEP_M : -DOOR_STEP_M) };
    return [...steps.slice(0, -1), ...walkInRoom(room, start, inside), { x: lane.doorX, y: wallY }, { x: lane.doorX, y: corridorY }];
  }
  const door = { x: lane.doorX, y: lane.at };
  const lanePath = lane.axis === 'x' ? [laneEntry(lane, start)] : [laneEntry(lane, start), door];
  return [...steps, ...lanePath, { x: lane.doorX, y: corridorY }];
};

const isSamePoint = (a: FloorPoint, b: FloorPoint) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;

const walkWithin = (from: Spot, to: Spot): FloorPoint[] => {
  const fromSteps = stepsOut(from);
  const toSteps = stepsOut(to).reverse();
  const fromStart = fromSteps[fromSteps.length - 1];
  const toStart = toSteps[0];
  const room = ROOM_OF[from.zone];
  if (room) return [...fromSteps.slice(0, -1), ...walkInRoom(room, fromStart, toStart), ...toSteps.slice(1)];
  const lane = ZONE_LANES[from.zone];
  return [...fromSteps, laneEntry(lane, fromStart), laneEntry(lane, toStart), ...toSteps];
};

// The walk from one spot to another. Within one room it goes round the furniture; otherwise it uses the corridor.
export const planRoute = (from: Spot, to: Spot, corridorOffset: number): FloorPoint[] => {
  const corridorY = CORRIDOR_Y + corridorOffset * CORRIDOR_SPREAD_M;
  const isSameRoom = from.zone === to.zone || (ROOM_OF[from.zone] !== undefined && ROOM_OF[from.zone] === ROOM_OF[to.zone]);
  const route = isSameRoom ? walkWithin(from, to) : [...wayOut(from, corridorY), ...wayOut(to, corridorY).reverse()];
  return route.filter((point, index) => index === 0 || !isSamePoint(point, route[index - 1]));
};

// Walking on the floor's axes: +x reads as right, −x left, +y towards the viewer, −y away.
export const facingFor = (from: FloorPoint, to: FloorPoint): Facing => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
};

export type Walker = {
  id: AvatarId;
  spot: Spot;
  position: FloorPoint;
  facing: Facing;
  route: FloorPoint[];
  isWalking: boolean;
  leavesAt: number;
  corridorOffset: number;
  // Metres moved so far. The walk frame follows it, so the feet keep pace with the ground.
  stride: number;
  // Set while something other than a walk moves them, like chasing the ball on a court.
  isStepping?: boolean;
  // Carrying a takeaway coffee from the machine to wherever they drink it. Gone when they leave there.
  hasCoffee?: boolean;
};

const WALK_SPEED_M_PER_S = 1.3;
const SHUFFLE_PERIOD_MS = 2400;
const WALK_FRAMES = 4;
// Ground covered per walk frame: a full 4-frame cycle is one step of each foot, about 0.7 m.
const STRIDE_PER_FRAME_M = 0.18;

// Everyone starts somewhere random, part-way through their visit, so the office is busy at once.
export const startCrowd = (now: number): Walker[] => {
  const taken = new Set<string>();
  return AVATAR_IDS.map((id) => {
    const place = pickSpot(taken);
    taken.add(place.id);
    return {
      id,
      spot: place,
      position: place.at,
      facing: place.facing,
      route: [],
      isWalking: false,
      leavesAt: now + stayMs(place.activity) * between(0.1, 1),
      corridorOffset: between(-0.5, 0.5),
      stride: 0,
    };
  });
};

const moveAlong = (walker: Walker, distance: number) => {
  let left = distance;
  while (left > 0 && walker.route.length > 0) {
    const [next] = walker.route;
    const dx = next.x - walker.position.x;
    const dy = next.y - walker.position.y;
    const gap = Math.hypot(dx, dy);
    if (gap > 0.001) walker.facing = facingFor(walker.position, next);
    if (gap <= left) {
      walker.position = next;
      walker.route.shift();
      walker.stride += gap;
      left -= gap;
    } else {
      walker.position = { x: walker.position.x + (dx / gap) * left, y: walker.position.y + (dy / gap) * left };
      walker.stride += left;
      left = 0;
    }
  }
};

// One tick of the whole crowd. With reduced motion, people move between spots without walking.
export const stepCrowd = (crowd: Walker[], now: number, elapsedMs: number, isReducedMotion: boolean) => {
  const taken = new Set(crowd.map((walker) => walker.spot.id));
  crowd.forEach((walker) => {
    if (walker.isWalking) {
      moveAlong(walker, (WALK_SPEED_M_PER_S * elapsedMs) / 1000);
      if (walker.route.length > 0) return;
      walker.isWalking = false;
      walker.facing = walker.spot.facing;
      walker.leavesAt = now + stayMs(walker.spot.activity);
      return;
    }

    if (now < walker.leavesAt) {
      const { shuffle } = walker.spot;
      if (shuffle && !isReducedMotion) {
        const sway = Math.sin((now / SHUFFLE_PERIOD_MS) * Math.PI * 2) * shuffle;
        const y = walker.spot.at.y + sway;
        walker.stride += Math.abs(y - walker.position.y);
        walker.position = { x: walker.spot.at.x, y };
      }
      return;
    }

    const isFromCoffee = walker.spot.activity === 'coffee';
    const next = isFromCoffee ? pickDrinkSpot(taken, walker.spot) : pickSpot(taken, walker.spot);
    walker.hasCoffee = isFromCoffee;
    taken.delete(walker.spot.id);
    taken.add(next.id);
    if (isReducedMotion) {
      walker.spot = next;
      walker.position = next.at;
      walker.facing = next.facing;
      walker.leavesAt = now + stayMs(next.activity);
      return;
    }
    walker.route = planRoute(walker.spot, next, walker.corridorOffset);
    walker.spot = next;
    walker.isWalking = true;
  });
};

const isOnTheMove = (walker: Walker, isReducedMotion: boolean) =>
  !isReducedMotion && (walker.isWalking || Boolean(walker.spot.shuffle) || Boolean(walker.isStepping));

export const isSeated = (walker: Walker) => !walker.isWalking && walker.spot.lift !== undefined;

// How far up to draw the walker: seated people sit on their seat, everyone else stands on the floor.
export const liftOf = (walker: Walker) => (isSeated(walker) ? (walker.spot.lift ?? 0) : 0);

// Seated people bob 1 px, each on their own beat so a row of desks doesn't move in step.
const SEATED_BOB_MS = 650;

const seatedRow = (walker: Walker, now: number, isReducedMotion: boolean) => {
  if (isReducedMotion) return SEATED_ROWS[0];
  const beat = Math.floor(now / SEATED_BOB_MS + (walker.corridorOffset + 0.5) * 2);
  return SEATED_ROWS[beat % 2];
};

// Which cell of the avatar's sheet to show: seated, stepping while moving, or standing (frame 0).
export const spriteCell = (walker: Walker, now: number, isReducedMotion: boolean) => {
  if (isSeated(walker)) return { column: FACING_ROW[walker.facing], row: seatedRow(walker, now, isReducedMotion) };
  const column = isOnTheMove(walker, isReducedMotion)
    ? Math.floor(walker.stride / STRIDE_PER_FRAME_M) % WALK_FRAMES
    : 0;
  return { column, row: FACING_ROW[walker.facing] };
};
