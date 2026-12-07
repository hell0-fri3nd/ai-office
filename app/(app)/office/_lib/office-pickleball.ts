import type { AvatarId } from './avatars';
import type { FloorPoint } from './floor-plan';
import { facingFor } from './office-life';

import type { Walker } from './office-life';

// Pickleball on the two courts, played by the rules:
// - Nobody plays alone. Two players make a singles game (1v1), four a doubles game (2v2); anyone
//   else waits at the side for the next game.
// - The serve is underhand, from behind the baseline, cross-court into the diagonal service box.
//   A serve that clips the net and still lands in the box is a let and is served again.
// - Two-bounce rule: the serve and the return must bounce before they are hit; after that the ball
//   may be volleyed, but never from inside the kitchen (2.13 m each side of the net).
// - A rally ends when a side can't return the ball: into the net, a kitchen fault, or a winner.
// - The ball never leaves the court lines.
// - Only the serving side scores. In doubles both partners serve before a side out ("second
//   server"); the game starts at 0-0-2. Games go to 11, won by 2.
// Players move to where the ball will be and wait for it there, then swing as it arrives.

// Mint for the west team, pale blue for the east, after the paddles in the reference photos.
export const PADDLE_FACES = [
  { face: '#9fd8b0', edge: '#6fae86' },
  { face: '#a9c6e0', edge: '#7896b4' },
] as const;
export const PADDLE_GRIP = '#1e1e22';
export const BALL_COLOUR = '#e4ec4a';
export const PADDLE_SIZE = { width: 4, height: 5 } as const;

type Team = 0 | 1;
type Half = 'even' | 'odd';

// The courts, in floor metres. The net runs across x; the west team plays from the low-x end.
const BASELINE_WEST = 17.07;
const NET_X = 23.735;
const HALF_LENGTH = NET_X - BASELINE_WEST;
const KITCHEN_M = 2.13;
export const COURTS = [
  { group: 'court-a', y0: 17.25, y1: 23.2 },
  { group: 'court-b', y0: 24.35, y1: 30.3 },
] as const;

// Where each court's calls ("Out", "Side out") show: over the net post on the far sideline.
export const CALL_POSTS = COURTS.map(({ y0 }) => ({ post: { x: NET_X, y: y0 - 0.45 }, heightM: 1.5 }));

const POINTS_TO_WIN = 11;
const RUN_M_PER_S = 3.4;
const SHUFFLE_M_PER_S = 2.4;
const SERVE_SETUP_MS = 2200;
const AFTER_POINT_MS = 1900;
const AFTER_GAME_MS = 5000;
// The reason a rally ended shows first, then what it means for the score.
const REASON_MS = 1000;
const ALONE_MAX_MS = 30_000;
const SWING_LEAD_MS = 220;
const SWING_HIT_MS = 110;
const SWING_FOLLOW_MS = 330;
const CONTACT_HEIGHT_M = 0.8;
const LIFT_HEIGHT_M = 0.75;

type ShotKind = 'serve' | 'return' | 'drop' | 'dink' | 'drive' | 'volley';

// How each kind of shot flies: where it bounces (distance from the net on the far side), how long
// the flight and the bounce take, how high it arcs, how far it carries after the bounce, and how
// often it goes wrong or can't be reached.
const SHOTS: Record<ShotKind, { land: [number, number]; flyS: number; afterS: number; arcM: number; carryM: number; error: number; winner: number }> = {
  serve: { land: [KITCHEN_M + 0.5, HALF_LENGTH - 0.4], flyS: 1.05, afterS: 0.45, arcM: 1.5, carryM: 1.3, error: 0.06, winner: 0.02 },
  return: { land: [4, HALF_LENGTH - 0.6], flyS: 1, afterS: 0.4, arcM: 1.3, carryM: 1.1, error: 0.08, winner: 0.03 },
  drop: { land: [0.6, 1.8], flyS: 1.1, afterS: 0.4, arcM: 1.4, carryM: 0.6, error: 0.16, winner: 0.05 },
  dink: { land: [0.5, 1.8], flyS: 0.85, afterS: 0.35, arcM: 0.75, carryM: 0.5, error: 0.09, winner: 0.06 },
  drive: { land: [3.5, HALF_LENGTH - 0.4], flyS: 0.65, afterS: 0.3, arcM: 0.55, carryM: 1, error: 0.13, winner: 0.18 },
  // A volley is hit before it bounces, so "land" is where it is met: never inside the kitchen.
  volley: { land: [KITCHEN_M + 0.15, 3.2], flyS: 0.6, afterS: 0, arcM: 0.45, carryM: 0, error: 0.12, winner: 0.2 },
};
const LET_CHANCE = 0.04;
const NET_HEIGHT_M = 0.86;
const NET_CLEARANCE_M = 0.15;
// Shots are aimed this far inside the sidelines, so a ball near the far one can still fly over the net.
const SIDELINE_AIM_M = 0.45;
const KITCHEN_FAULT_CHANCE = 0.04;

type Segment = { from: FloorPoint; to: FloorPoint; h0: number; h1: number; arcM: number; start: number; end: number };

type Ending = { reason: string; loser?: Team };

type Shot = {
  index: number;
  segments: Segment[];
  // Who plays the ball next, where and when. Missing when the shot ends the rally.
  receiver?: AvatarId;
  contact?: FloorPoint;
  contactAt: number;
  isLowContact: boolean;
  ending?: Ending;
};

type Player = { id: AvatarId; team: Team; half: Half };

type Match = {
  players: Player[];
  isDoubles: boolean;
  score: [number, number];
  serving: Team;
  server: 1 | 2;
  serverId: AvatarId;
  phase: 'serve' | 'rally' | 'pause' | 'over';
  phaseUntil: number;
  shot?: Shot;
  ballRest?: FloorPoint;
  reason?: string;
  result?: string;
  reasonUntil: number;
};

type Swing = { at: number; isLow: boolean };

export type Courts = {
  matches: (Match | undefined)[];
  swings: Map<AvatarId, Swing>;
  waitingSince: Map<AvatarId, number>;
};

export const startCourts = (): Courts => ({ matches: COURTS.map(() => undefined), swings: new Map(), waitingSince: new Map() });

export const isPlaying = (walker: Walker) => walker.spot.activity === 'pickleball' && !walker.isWalking;

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pickOne = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const distance = (a: FloorPoint, b: FloorPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const lerp = (a: FloorPoint, b: FloorPoint, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

// West plays from the low-x end, east from the high-x end.
const sign = (team: Team) => (team === 0 ? -1 : 1);
const xAt = (team: Team, fromNetM: number) => NET_X + sign(team) * fromNetM;

// The even half is on each player's right as they face the net, so even halves are diagonal.
const halfY = (court: (typeof COURTS)[number], team: Team, half: Half) => {
  const middle = (court.y0 + court.y1) / 2;
  const quarter = (court.y1 - court.y0) / 4;
  const isHigh = (team === 0) === (half === 'even');
  return middle + (isHigh ? quarter : -quarter);
};

const team = (match: Match, of: Team) => match.players.filter((player) => player.team === of);
const playerOf = (match: Match, id: AvatarId) => match.players.find((player) => player.id === id);
const partnerOf = (match: Match, player: Player) => match.players.find((other) => other.team === player.team && other.id !== player.id);


// In singles the server stands on the even side when their score is even; the receiver faces them.
const setSinglesSides = (match: Match) => {
  if (match.isDoubles) return;
  const half: Half = match.score[match.serving] % 2 === 0 ? 'even' : 'odd';
  match.players.forEach((player) => (player.half = half));
};

const startMatch = (ids: AvatarId[], now: number): Match => {
  const isDoubles = ids.length >= 4;
  const players: Player[] = ids.slice(0, isDoubles ? 4 : 2).map((id, i) => ({
    id,
    team: (i % 2) as Team,
    half: i < 2 ? 'even' : 'odd',
  }));
  const serving = (Math.random() < 0.5 ? 0 : 1) as Team;
  const match: Match = {
    players,
    isDoubles,
    score: [0, 0],
    serving,
    // Doubles starts at 0-0-2: the first side only gets one server.
    server: isDoubles ? 2 : 1,
    serverId: players.find((player) => player.team === serving && player.half === 'even')?.id ?? players[0].id,
    phase: 'serve',
    phaseUntil: now + SERVE_SETUP_MS,
    reasonUntil: 0,
  };
  setSinglesSides(match);
  match.result = 'New game';
  return match;
};

// The receiver of a serve is the player in the diagonal box: the same half, on the other side.
const receiverOf = (match: Match) => {
  const server = playerOf(match, match.serverId);
  const other = match.serving === 0 ? 1 : 0;
  return team(match, other).find((player) => player.half === server?.half) ?? team(match, other)[0];
};

const servePoint = (court: (typeof COURTS)[number], match: Match) => {
  const server = playerOf(match, match.serverId);
  return server ? { x: xAt(server.team, HALF_LENGTH + 0.35), y: halfY(court, server.team, server.half) } : undefined;
};

// Where a player stands when they are not chasing the ball.
const homeOf = (court: (typeof COURTS)[number], match: Match, player: Player) => {
  const middle = (court.y0 + court.y1) / 2;
  const y = match.isDoubles || match.phase !== 'rally' ? halfY(court, player.team, player.half) : middle;
  const back = HALF_LENGTH - 0.3;
  const up = KITCHEN_M + 0.25;
  if (match.phase !== 'rally') {
    if (player.team === match.serving) {
      return { x: xAt(player.team, player.id === match.serverId ? HALF_LENGTH + 0.35 : HALF_LENGTH - 0.2), y };
    }
    return { x: xAt(player.team, player.id === receiverOf(match)?.id ? back : up), y };
  }
  // The receiving side comes up to the kitchen after the return; the serving side waits at the back
  // for the return to bounce, and comes up once it has played the third shot.
  const shotsPlayed = match.shot ? match.shot.index : 0;
  const isUp = player.team === match.serving ? shotsPlayed >= 2 : shotsPlayed >= 1;
  return { x: xAt(player.team, isUp ? up : back), y };
};

const kindFor = (match: Match, index: number, targetIsUp: boolean): ShotKind => {
  if (index === 0) return 'serve';
  if (index === 1) return 'return';
  if (index === 2) return Math.random() < 0.7 ? 'drop' : 'drive';
  if (targetIsUp) return Math.random() < 0.55 ? 'dink' : 'volley';
  return Math.random() < 0.6 ? 'drive' : 'drop';
};

// The ball's height along a piece of its flight, with a lob on top.
const heightOn = (segment: Segment, t: number) => segment.h0 + (segment.h1 - segment.h0) * t + 4 * segment.arcM * t * (1 - t);

// The lob a shot needs so that it clears the net: a ball dropping short of the net flies higher.
const clearing = (from: FloorPoint, to: FloorPoint, h0: number, h1: number, arcM: number) => {
  const t = (NET_X - from.x) / (to.x - from.x);
  if (t <= 0 || t >= 1) return arcM;
  const straight = h0 + (h1 - h0) * t;
  return Math.max(arcM, (NET_HEIGHT_M + NET_CLEARANCE_M - straight) / (4 * t * (1 - t)));
};

// Plans the next shot: who it goes to, where it bounces and is met, and whether it ends the rally.
const planShot = (court: (typeof COURTS)[number], match: Match, hitter: Player, from: FloorPoint, index: number, now: number, crowd: readonly Walker[]): Shot => {
  const other: Team = hitter.team === 0 ? 1 : 0;
  const target = index === 0 ? receiverOf(match) : pickOne(team(match, other));
  const targetWalker = crowd.find(({ id }) => id === target.id);
  const targetAt = targetWalker?.position ?? { x: xAt(other, HALF_LENGTH - 0.3), y: (court.y0 + court.y1) / 2 };
  const targetIsUp = Math.abs(targetAt.x - NET_X) < KITCHEN_M + 1.2;
  const kind = kindFor(match, index, targetIsUp);
  const shape = SHOTS[kind];
  const isLowContact = index === 0 || kind === 'dink' || kind === 'drop';
  const startH = index === 0 ? 0.5 : CONTACT_HEIGHT_M;

  // Aim: the serve into the diagonal box, everything else near the player it is played to.
  const [yMin, yMax] =
    index === 0
      ? (() => {
          const middle = (court.y0 + court.y1) / 2;
          const y = halfY(court, other, target.half);
          return y > middle ? [middle + 0.3, court.y1 - SIDELINE_AIM_M] : [court.y0 + SIDELINE_AIM_M, middle - 0.3];
        })()
      : [court.y0 + SIDELINE_AIM_M, court.y1 - SIDELINE_AIM_M];
  const aimY = clamp(targetAt.y + random(-0.9, 0.9), yMin, yMax);
  const land = { x: xAt(other, random(...shape.land)), y: aimY };
  const away = sign(other);
  const roll = Math.random();
  const flyEnd = now + shape.flyS * 1000;

  // A serve that clips the net and still lands in the box is a let: served again.
  if (index === 0 && roll < LET_CHANCE) {
    const net = lerp(from, land, (NET_X - from.x) / (land.x - from.x));
    const atNet = now + shape.flyS * 600;
    return {
      index,
      contactAt: flyEnd + 400,
      isLowContact,
      ending: { reason: 'Let' },
      segments: [
        { from, to: net, h0: startH, h1: 0.95, arcM: shape.arcM * 0.5, start: now, end: atNet },
        { from: net, to: land, h0: 0.95, h1: 0, arcM: 0.15, start: atNet, end: flyEnd },
        { from: land, to: { x: land.x + away * 0.9, y: land.y }, h0: 0, h1: 0, arcM: 0.25, start: flyEnd, end: flyEnd + 400 },
      ],
    };
  }

  // The hitter can't make the shot: it goes into the net.
  if (roll < LET_CHANCE + shape.error) {
    const net = lerp(from, land, (NET_X - from.x) / (land.x - from.x));
    const atNet = now + shape.flyS * 600;
    const dropped = { x: NET_X - away * 0.3, y: net.y };
    return {
      index,
      contactAt: atNet + 350,
      isLowContact,
      ending: { reason: 'Net', loser: hitter.team },
      segments: [
        { from, to: net, h0: startH, h1: 0.55, arcM: shape.arcM * 0.4, start: now, end: atNet },
        { from: net, to: dropped, h0: 0.55, h1: 0, arcM: 0, start: atNet, end: atNet + 350 },
      ],
    };
  }

  const isWinner = roll > 1 - shape.winner;
  const isVolley = kind === 'volley';
  const contactAt = flyEnd + shape.afterS * 1000;
  let contact = isVolley ? land : { x: xAt(other, Math.abs(land.x - NET_X) + shape.carryM), y: land.y + random(-0.3, 0.3) };

  // A winner goes where the player can't get to; anything else is met where they can reach in time.
  if (isWinner) {
    const middle = (court.y0 + court.y1) / 2;
    const wide = targetAt.y > middle ? court.y0 + 0.35 : court.y1 - 0.35;
    contact = { x: contact.x, y: wide };
    const past = { x: contact.x + away * 1.6, y: wide };
    const segments: Segment[] = isVolley
      ? [{ from, to: past, h0: startH, h1: 0, arcM: clearing(from, past, startH, 0, shape.arcM), start: now, end: contactAt + 300 }]
      : [
          { from, to: { ...land, y: wide }, h0: startH, h1: 0, arcM: clearing(from, land, startH, 0, shape.arcM), start: now, end: flyEnd },
          { from: { ...land, y: wide }, to: past, h0: 0, h1: 0.3, arcM: 0.4, start: flyEnd, end: contactAt + 300 },
        ];
    return { index, segments, receiver: target.id, contact, contactAt: contactAt + 300, isLowContact, ending: { reason: 'Winner', loser: other } };
  }

  const reach = (RUN_M_PER_S * (contactAt - now)) / 1000 * 0.85;
  const gap = distance(targetAt, contact);
  if (gap > reach) contact = lerp(targetAt, contact, reach / gap);
  // Volleys are only made from outside the kitchen.
  if (isVolley) contact = { x: xAt(other, Math.max(KITCHEN_M + 0.15, Math.abs(contact.x - NET_X))), y: contact.y };

  const segments: Segment[] = isVolley
    ? [{ from, to: contact, h0: startH, h1: 0.95, arcM: clearing(from, contact, startH, 0.95, shape.arcM), start: now, end: contactAt }]
    : [
        { from, to: land, h0: startH, h1: 0, arcM: clearing(from, land, startH, 0, shape.arcM), start: now, end: flyEnd },
        { from: land, to: contact, h0: 0, h1: LIFT_HEIGHT_M, arcM: 0.35, start: flyEnd, end: contactAt },
      ];
  // Now and then a volley is played with a foot in the kitchen: a fault on the volleyer.
  const ending = isVolley && Math.random() < KITCHEN_FAULT_CHANCE ? { reason: 'Kitchen', loser: other } : undefined;
  return { index, segments, receiver: target.id, contact, contactAt, isLowContact, ending };
};

// The ball stays inside the court lines: every point of its flight, where it is met, and where it stops.
const BALL_MARGIN_M = 0.1;
const inCourt = (court: (typeof COURTS)[number], { x, y }: FloorPoint): FloorPoint => ({
  x: clamp(x, BASELINE_WEST + BALL_MARGIN_M, NET_X + HALF_LENGTH - BALL_MARGIN_M),
  y: clamp(y, court.y0 + BALL_MARGIN_M, court.y1 - BALL_MARGIN_M),
});

const playShot = (court: (typeof COURTS)[number], match: Match, hitter: Player, from: FloorPoint, index: number, now: number, crowd: readonly Walker[]): Shot => {
  const shot = planShot(court, match, hitter, inCourt(court, from), index, now, crowd);
  return {
    ...shot,
    contact: shot.contact && inCourt(court, shot.contact),
    segments: shot.segments.map((segment) => ({ ...segment, from: inCourt(court, segment.from), to: inCourt(court, segment.to) })),
  };
};

// Scores the rally: only the serving side scores; otherwise the serve passes on.
const endRally = (match: Match, ending: Ending, now: number) => {
  match.reason = ending.reason;
  match.reasonUntil = now + REASON_MS;
  match.phase = 'pause';
  match.phaseUntil = now + AFTER_POINT_MS;
  if (ending.loser === undefined) {
    match.result = 'Serve again';
    return;
  }
  const winner: Team = ending.loser === 0 ? 1 : 0;
  if (winner === match.serving) {
    match.score[winner] += 1;
    const server = playerOf(match, match.serverId);
    const partner = server && partnerOf(match, server);
    // The server switches sides with their partner after every point they win.
    if (server && partner) [server.half, partner.half] = [partner.half, server.half];
    const lead = match.score[winner] - match.score[ending.loser];
    if (match.score[winner] >= POINTS_TO_WIN && lead >= 2) {
      match.phase = 'over';
      match.phaseUntil = now + AFTER_GAME_MS;
      match.result = `Game ${match.score[winner]}-${match.score[ending.loser]}`;
      return;
    }
    match.result = 'Point';
  } else if (match.isDoubles && match.server === 1) {
    const server = playerOf(match, match.serverId);
    const partner = server && partnerOf(match, server);
    match.server = 2;
    if (partner) match.serverId = partner.id;
    match.result = 'Second server';
  } else {
    match.serving = winner;
    match.server = 1;
    match.serverId = (team(match, winner).find((player) => player.half === 'even') ?? team(match, winner)[0]).id;
    match.result = 'Side out';
  }
  setSinglesSides(match);
};

// Moves a player towards a point, facing the net, with the walk frames running while they move.
const moveTo = (walker: Walker, to: FloorPoint, speed: number, elapsedMs: number, facing: Walker['facing']) => {
  const gap = distance(walker.position, to);
  const step = Math.min(gap, (speed * elapsedMs) / 1000);
  walker.isStepping = step > 0.002;
  walker.facing = facing;
  if (step <= 0) return;
  walker.position = lerp(walker.position, to, step / gap);
  walker.stride += step;
};

export const stepCourts = (courts: Courts, crowd: readonly Walker[], now: number, elapsedMs: number, isReducedMotion: boolean) => {
  crowd.forEach((walker) => {
    if (!isPlaying(walker)) {
      walker.isStepping = false;
      courts.waitingSince.delete(walker.id);
    }
  });

  COURTS.forEach((court, index) => {
    const present = crowd.filter((walker) => isPlaying(walker) && walker.spot.group === court.group);
    let match = courts.matches[index];

    // Someone left mid-game, or motion is reduced: the game stops.
    if (match && (isReducedMotion || match.players.some(({ id }) => !present.some((walker) => walker.id === id)))) {
      match = undefined;
    }
    if (match?.phase === 'over' && now >= match.phaseUntil) {
      // After a game, about half the players stay on for another.
      match.players.forEach(({ id }) => {
        const walker = crowd.find((one) => one.id === id);
        if (walker) walker.leavesAt = now + (Math.random() < 0.5 ? random(500, 3000) : 90_000);
      });
      match = undefined;
    }
    if (!match && !isReducedMotion && present.length >= 2) {
      const ids = present.map(({ id }) => id).sort((a, b) => (courts.waitingSince.get(a) ?? now) - (courts.waitingSince.get(b) ?? now));
      match = startMatch(ids, now);
    }
    courts.matches[index] = match;

    // Everyone not in the game waits by the sideline, holding their paddle.
    const waiting = present.filter((walker) => !match?.players.some(({ id }) => id === walker.id));
    waiting.forEach((walker, i) => {
      if (!courts.waitingSince.has(walker.id)) courts.waitingSince.set(walker.id, now);
      if (isReducedMotion) return;
      const bench = { x: BASELINE_WEST + 1.2 + i * 0.9, y: court.y0 - 0.6 };
      moveTo(walker, bench, SHUFFLE_M_PER_S, elapsedMs, distance(walker.position, bench) > 0.05 ? facingFor(walker.position, bench) : 'down');
      // Alone on the court for too long: give up and go do something else.
      if (!match && present.length === 1) walker.leavesAt = Math.min(walker.leavesAt, (courts.waitingSince.get(walker.id) ?? now) + ALONE_MAX_MS);
    });
    if (!match) return;
    match.players.forEach(({ id }) => courts.waitingSince.delete(id));

    const walkerOf = (id: AvatarId) => crowd.find((walker) => walker.id === id);

    // Run the rally.
    if (match.phase === 'serve' && now >= match.phaseUntil) {
      const server = playerOf(match, match.serverId);
      const from = servePoint(court, match);
      if (server && from) {
        courts.swings.set(server.id, { at: now, isLow: true });
        match.shot = playShot(court, match, server, from, 0, now, crowd);
        match.phase = 'rally';
        match.result = undefined;
      }
    }
    if (match.phase === 'rally' && match.shot && now >= match.shot.contactAt) {
      const { shot } = match;
      const ending = shot.ending;
      const lastSegment = shot.segments[shot.segments.length - 1];
      if (ending) {
        match.ballRest = lastSegment.to;
        // A kitchen fault is called on the volley itself, so the volleyer still swings.
        if (ending.reason === 'Kitchen' && shot.receiver) courts.swings.set(shot.receiver, { at: now, isLow: false });
        endRally(match, ending, now);
      } else if (shot.receiver && shot.contact) {
        const hitter = playerOf(match, shot.receiver);
        if (hitter) {
          courts.swings.set(hitter.id, { at: now, isLow: shot.isLowContact });
          match.shot = playShot(court, match, hitter, walkerOf(hitter.id)?.position ?? shot.contact, shot.index + 1, now, crowd);
        }
      }
    }
    if (match.phase === 'pause' && now >= match.phaseUntil) {
      match.phase = 'serve';
      match.phaseUntil = now + SERVE_SETUP_MS;
      match.shot = undefined;
      match.ballRest = undefined;
      match.result = undefined;
    }

    // Move the players: the one the ball is going to runs to meet it; everyone else to their place.
    const netward = (player: Player) => (player.team === 0 ? 'right' : 'left');
    match.players.forEach((player) => {
      const walker = walkerOf(player.id);
      if (!walker) return;
      // Nobody leaves in the middle of a game.
      walker.leavesAt = Math.max(walker.leavesAt, now + 3000);
      const isChasing = match.phase === 'rally' && match.shot?.receiver === player.id && match.shot.contact;
      const to = isChasing ? match.shot!.contact! : homeOf(court, match, player);
      moveTo(walker, to, isChasing ? RUN_M_PER_S : SHUFFLE_M_PER_S, elapsedMs, netward(player));
    });
  });
};

export type Ball = { court: number; point: FloorPoint; heightM: number };

// On this view a ball h metres up is drawn where the floor h metres further back (−x and −y) would
// be. A high ball near the west baseline or the far sideline would show over the glass, in the office
// or the corridor. So the ball flies no higher than keeps it drawn over the court, give or take the
// height of the net, which the art itself draws past those lines.
const MAX_BALL_HEIGHT_M = 2.2;
// Between the far sideline and the glass there is only about a metre of floor.
const DRAWN_PAST_LINE_M = 0.8;
const heightCap = (court: (typeof COURTS)[number], { x, y }: FloorPoint) =>
  Math.max(0, Math.min(MAX_BALL_HEIGHT_M, x - BASELINE_WEST + DRAWN_PAST_LINE_M, y - court.y0 + DRAWN_PAST_LINE_M));

// Where each court's ball is: in the server's hand, in flight, or lying where the rally ended.
export const ballsOf = (courts: Courts, crowd: readonly Walker[], now: number): Ball[] =>
  courts.matches.flatMap((match, court) => {
    if (!match) return [];
    if (match.phase === 'serve') {
      const server = crowd.find(({ id }) => id === match.serverId);
      if (!server) return [];
      const team = playerOf(match, match.serverId)?.team ?? 0;
      return [{ court, point: inCourt(COURTS[court], { x: server.position.x - sign(team) * 0.3, y: server.position.y }), heightM: 0.6 }];
    }
    if (match.phase !== 'rally' || !match.shot) return match.ballRest ? [{ court, point: match.ballRest, heightM: 0 }] : [];
    const { segments } = match.shot;
    const segment = segments.find(({ end }) => now < end) ?? segments[segments.length - 1];
    const t = clamp((now - segment.start) / (segment.end - segment.start), 0, 1);
    const point = lerp(segment.from, segment.to, t);
    return [{ court, point, heightM: clamp(heightOn(segment, t), 0, heightCap(COURTS[court], point)) }];
  });

// The score for a court's wall scoreboard, or nothing when no game is on.
export type CourtScore = { west: number; east: number; serving: 'west' | 'east'; server: 1 | 2 } | undefined;

export const scoreOf = (courts: Courts, court: number): CourtScore => {
  const match = courts.matches[court];
  if (!match) return undefined;
  return { west: match.score[0], east: match.score[1], serving: match.serving === 0 ? 'west' : 'east', server: match.server };
};

// The last call on each court: why a rally ended, then what it means for the score.
export const callsOf = (courts: Courts, crowd: readonly Walker[], now: number): string[] =>
  COURTS.map((court, index) => {
    const match = courts.matches[index];
    if (!match) {
      const waiting = crowd.filter((walker) => isPlaying(walker) && walker.spot.group === court.group).length;
      return waiting === 1 ? 'Need a player' : '';
    }
    return match.reason && now < match.reasonUntil ? match.reason : match.result ?? '';
  });

// Where the paddle face's top-left corner sits in the 32 px frame, for a player facing right.
// The left-facing pose is the mirror image.
const POSES = {
  ready: { x: 21, y: 15 },
  back: { x: 17, y: 14 },
  backLow: { x: 17, y: 20 },
  contact: { x: 23, y: 11 },
  contactLow: { x: 22, y: 17 },
  follow: { x: 22, y: 8 },
} as const;

// The paddle for a player on a court, with their team's colour. Players without a game hold it still.
export const paddleAt = (courts: Courts, walker: Walker, now: number, isReducedMotion: boolean) => {
  const index = COURTS.findIndex((court) => court.group === walker.spot.group);
  const match = courts.matches[index];
  const player = match ? playerOf(match, walker.id) : undefined;
  let pose: { x: number; y: number } = POSES.ready;
  if (match && player && !isReducedMotion) {
    const swing = courts.swings.get(walker.id);
    const shot = match.shot;
    const isNext = match.phase === 'rally' && shot?.receiver === walker.id;
    const isServing = match.phase === 'serve' && match.serverId === walker.id && now > match.phaseUntil - SWING_LEAD_MS * 2;
    if (isServing) pose = POSES.backLow;
    else if (isNext && shot && now > shot.contactAt - SWING_LEAD_MS) pose = shot.isLowContact ? POSES.backLow : POSES.back;
    else if (swing && now - swing.at < SWING_HIT_MS) pose = swing.isLow ? POSES.contactLow : POSES.contact;
    else if (swing && now - swing.at < SWING_FOLLOW_MS) pose = POSES.follow;
  }
  const x = walker.facing === 'left' ? 32 - pose.x - PADDLE_SIZE.width : pose.x;
  const colour = player ? player.team : (walker.id.charCodeAt(2) % 2 as Team);
  return { x, y: pose.y, colour };
};
