'use client';

import { useEffect, useRef } from 'react';

import { AVATAR_IDS, SPRITE_SCALE, avatarSheet } from '../_lib/avatars';
import { FLOOR_IMAGE, imagePxToFloor, projectRaisedToImagePx } from '../_lib/floor-plan';
import { DOORS, DOOR_TRAVEL_MS, doorShape, isSomeoneAt } from '../_lib/office-doors';
import { isSeated, liftOf, spriteCell, startCrowd, stepCrowd } from '../_lib/office-life';
import { publishCourtScores } from '../_lib/court-score-store';
import { lineOf, startChats, stepChats } from '../_lib/office-chat';
import { DART_COLOURS, DART_CORNER_BOX, cornerOf, dartInFlight, dartsLineOf, drawDartCorner, startDarts, stepDarts } from '../_lib/office-darts';
import { BALL_COLOUR, CALL_POSTS, COURTS, PADDLE_FACES, PADDLE_GRIP, PADDLE_SIZE, ballsOf, callsOf, isPlaying, paddleAt, scoreOf, startCourts, stepCourts } from '../_lib/office-pickleball';
import { PS5_CANVAS, PS5_FIGHTER_SHEET, PS5_SCREEN, drawFight, isGaming, startFight, stepFight, stillFight } from '../_lib/office-ps5';
import {
  POOL_ART,
  POOL_BALL_COUNT,
  POOL_COLOURS,
  cueOf,
  isPlayingBilliards,
  poolBallColour,
  poolBallsAt,
  restingCueOf,
  startBilliards,
  stepBilliards,
} from '../_lib/office-billiards';
import { SEAT_OCCLUDERS } from '../_lib/office-seats';
import {
  PADDLE_SIZE_PX as TABLE_PADDLE_SIZE,
  TABLE_ART,
  TABLE_BALL_COLOUR,
  TABLE_COLOURS,
  TABLE_HEIGHT_M,
  TABLE_PADDLE,
  isOverTable,
  isPlayingTableTennis,
  keepyUpBall,
  startTableTennis,
  stepTableTennis,
  tableTennisBall,
  tablePaddleAt,
} from '../_lib/office-table-tennis';
import { PUFF_COUNT, smokingPose } from '../_lib/office-smoking';
import { WALL_PIECES, wallOutline } from '../_lib/office-walls';

import type { AvatarId } from '../_lib/avatars';
import type { Billiards } from '../_lib/office-billiards';
import type { Door } from '../_lib/office-doors';
import type { Fight, SpriteSheet } from '../_lib/office-ps5';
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

// The paddle in hand on the courts: a face with a darker edge and a short black grip below it.
type PaddleParts = { face?: HTMLSpanElement; grip?: HTMLSpanElement };

const drawPaddle = ({ face, grip }: PaddleParts, at: { x: number; y: number; colour: 0 | 1 } | undefined) => {
  [face, grip].forEach((part) => part && (part.style.visibility = at ? 'inherit' : 'hidden'));
  if (!at || !face || !grip) return;
  // The paddle shows the player's team: mint for the west end, blue for the east.
  face.style.background = PADDLE_FACES[at.colour].face;
  face.style.borderColor = PADDLE_FACES[at.colour].edge;
  face.style.left = framePercent(at.x);
  face.style.top = framePercent(at.y);
  grip.style.left = framePercent(at.x + 1.5);
  grip.style.top = framePercent(at.y + PADDLE_SIZE.height);
};

// The ball is about 3 sprite pixels across, with a shadow on the court under it.
const BALL_PX = 3 * SPRITE_SCALE;
type BallParts = { ball?: HTMLSpanElement; shadow?: HTMLSpanElement };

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

// A speech bubble over someone's head: the line they are saying, popping in over three steps.
// Head height above the feet, in metres: the top of the 32 px sprite.
const HEAD_M = 1.55;
// Tailwind's translate classes place the bubble; the pop only nudges it on top of that.
const BUBBLE_POP = [
  { opacity: 0, transform: 'translateY(4px)' },
  { opacity: 1, transform: 'none' },
];

const drawBubble = (bubble: HTMLSpanElement, walker: Walker, line: string | undefined, isReducedMotion: boolean) => {
  if (!line) {
    if (bubble.style.visibility !== 'hidden') bubble.style.visibility = 'hidden';
    bubble.textContent = '';
    return;
  }
  const head = projectRaisedToImagePx(walker.position, liftOf(walker) + HEAD_M);
  bubble.style.left = share(head.x, FLOOR_IMAGE.width);
  bubble.style.top = share(head.y, FLOOR_IMAGE.height);
  if (bubble.textContent === line) return;
  bubble.textContent = line;
  bubble.style.visibility = 'visible';
  if (!isReducedMotion) bubble.animate(BUBBLE_POP, { duration: 180, easing: 'steps(3, end)' });
};

// A referee's call over the net post ("Out", "Side out", "Need a player"): pale text with a dark
// outline so it reads on the court. The score itself is on the wall scoreboards.
const CALL = { text: '#f4f6f7', outline: '#1f252b' } as const;

const drawCall = (text: SVGTextElement | undefined, call: string) => {
  if (!text || text.textContent === call) return;
  text.textContent = call;
};

const CallPost = ({ index, keepCall }: { index: number; keepCall: (court: number) => (element: SVGTextElement | null) => void }) => {
  const { post, heightM } = CALL_POSTS[index];
  const at = projectRaisedToImagePx(post, heightM);
  return (
    <svg
      className="absolute inset-0 size-full"
      viewBox={`0 0 ${FLOOR_IMAGE.width} ${FLOOR_IMAGE.height}`}
      preserveAspectRatio="none"
      style={{ zIndex: depthOf(post) }}
    >
      <text
        ref={keepCall(index)}
        x={at.x}
        y={at.y}
        textAnchor="middle"
        fill={CALL.text}
        stroke={CALL.outline}
        strokeWidth={3}
        paintOrder="stroke"
        fontFamily="ui-monospace, monospace"
        fontWeight={700}
        fontSize={9}
      />
    </svg>
  );
};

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

// The TV shows the fight only while someone is at the PS5; otherwise the art's own screen shows.
// It starts a new match each time someone sits down, and with reduced motion it holds one frame.
// The fighters' sprite sheet loads in the background; until it has, the TV stays as drawn.
const drawPs5 = (screen: HTMLCanvasElement, sheet: SpriteSheet | undefined, fight: Fight | undefined, isOn: boolean, now: number, isReducedMotion: boolean) => {
  screen.style.visibility = isOn && sheet ? 'inherit' : 'hidden';
  if (!isOn || !sheet) return undefined;
  if (isReducedMotion && fight) return fight;
  const current = fight ?? (isReducedMotion ? stillFight(now) : startFight(now));
  if (!isReducedMotion) stepFight(current, now);
  const context = screen.getContext('2d');
  if (context) drawFight(context, current, sheet, now);
  return current;
};

// Table tennis: a red rubber paddle with a short wooden handle, and a small white ball with its shadow
// on the table top or the floor below it.
type TablePaddleParts = { face?: HTMLSpanElement; handle?: HTMLSpanElement };
type TableBallParts = { ball?: HTMLSpanElement; shadow?: HTMLSpanElement };
const TABLE_BALL_PX = 2;

const drawTablePaddle = ({ face, handle }: TablePaddleParts, at: { x: number; y: number } | undefined) => {
  [face, handle].forEach((part) => part && (part.style.visibility = at ? 'inherit' : 'hidden'));
  if (!at || !face || !handle) return;
  face.style.left = framePercent(at.x);
  face.style.top = framePercent(at.y);
  handle.style.left = framePercent(at.x + 1);
  handle.style.top = framePercent(at.y + TABLE_PADDLE_SIZE.height);
};

const drawTableBall = ({ ball, shadow }: TableBallParts, flight: { at: FloorPoint; heightM: number } | undefined) => {
  [ball, shadow].forEach((part) => part && (part.style.visibility = flight ? 'visible' : 'hidden'));
  if (!flight || !ball || !shadow) return;
  const up = projectRaisedToImagePx(flight.at, flight.heightM);
  const surface = isOverTable(flight.at) && flight.heightM >= TABLE_HEIGHT_M ? TABLE_HEIGHT_M : 0;
  const down = projectRaisedToImagePx(flight.at, surface);
  ball.style.left = share(up.x, FLOOR_IMAGE.width);
  ball.style.top = share(up.y, FLOOR_IMAGE.height);
  shadow.style.left = share(down.x, FLOOR_IMAGE.width);
  shadow.style.top = share(down.y, FLOOR_IMAGE.height);
  // Over the table, the ball sorts by where it is; just above the top, it stays in front of it.
  ball.style.zIndex = depthOf(flight.at);
  shadow.style.zIndex = depthOf(flight.at);
};

// The table's new top and net, laid over the dark table in the art.
const TableTennisTable = () => {
  const [a, b, c, d] = TABLE_ART.top;
  return (
    <>
      <svg
        className="absolute inset-0 size-full"
        viewBox={`0 0 ${FLOOR_IMAGE.width} ${FLOOR_IMAGE.height}`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        style={{ zIndex: depthOf(TABLE_ART.topDepthAt) }}
      >
        <polygon points={toPoints([a, b, c, d])} fill={TABLE_COLOURS.top} stroke={TABLE_COLOURS.line} strokeWidth={1.2} />
        <line x1={TABLE_ART.centreLine[0].x} y1={TABLE_ART.centreLine[0].y} x2={TABLE_ART.centreLine[1].x} y2={TABLE_ART.centreLine[1].y} stroke={TABLE_COLOURS.line} strokeWidth={0.8} />
      </svg>
      <svg
        className="absolute inset-0 size-full"
        viewBox={`0 0 ${FLOOR_IMAGE.width} ${FLOOR_IMAGE.height}`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        style={{ zIndex: depthOf(TABLE_ART.netDepthAt) }}
      >
        <polygon points={toPoints([...TABLE_ART.net])} fill={TABLE_COLOURS.net} />
        <line x1={TABLE_ART.tape[0].x} y1={TABLE_ART.tape[0].y} x2={TABLE_ART.tape[1].x} y2={TABLE_ART.tape[1].y} stroke={TABLE_COLOURS.tape} strokeWidth={1} />
        {[TABLE_ART.net[0], TABLE_ART.net[1]].map((foot, i) => (
          <line key={i} x1={foot.x} y1={foot.y} x2={TABLE_ART.net[i === 0 ? 3 : 2].x} y2={TABLE_ART.net[i === 0 ? 3 : 2].y} stroke={TABLE_COLOURS.post} strokeWidth={1.2} />
        ))}
      </svg>
    </>
  );
};

// Pool: each player's cue, aimed at the cue ball by whoever is shooting and held upright by the rest.
type CueParts = { svg: SVGSVGElement; shaft: SVGLineElement; butt: SVGLineElement };
type Px = { x: number; y: number };

const setLine = (line: SVGLineElement, a: Px, b: Px) => {
  line.setAttribute('x1', a.x.toFixed(1));
  line.setAttribute('y1', a.y.toFixed(1));
  line.setAttribute('x2', b.x.toFixed(1));
  line.setAttribute('y2', b.y.toFixed(1));
};

const POOL_TOP_DEPTH = Number(depthOf(POOL_ART.depthAt));

const drawCue = ({ svg, shaft, butt }: CueParts, walker: Walker, aimed: ReturnType<typeof cueOf>) => {
  const isOn = isPlayingBilliards(walker);
  svg.style.visibility = isOn ? 'visible' : 'hidden';
  if (!isOn) return;
  if (aimed && aimed.shooter === walker.id) {
    setLine(shaft, aimed.tip, aimed.grip);
    setLine(butt, aimed.grip, aimed.butt);
    // Over the table and its balls, under anyone standing in front of the table.
    svg.style.zIndex = String(POOL_TOP_DEPTH + 2);
    return;
  }
  const resting = restingCueOf(walker);
  setLine(shaft, resting.top, resting.grip);
  setLine(butt, resting.grip, resting.bottom);
  svg.style.zIndex = String(Number(depthOf(walker.position)) + 1);
};

const drawPoolBalls = (balls: ReadonlyMap<number, SVGRectElement>, game: Billiards) => {
  poolBallsAt(game).forEach((at, index) => {
    const ball = balls.get(index);
    if (!ball) return;
    ball.style.visibility = at ? 'visible' : 'hidden';
    if (!at) return;
    ball.setAttribute('x', (at.x - POOL_BALL_PX / 2).toFixed(1));
    ball.setAttribute('y', (at.y - POOL_BALL_PX / 2).toFixed(1));
  });
};

const POOL_BALL_PX = 2;

// The table's cloth redrawn without the balls painted on it, its pockets, and the balls in play.
const PoolTable = ({ keepBall }: { keepBall: (index: number) => (element: SVGRectElement | null) => void }) => (
  <svg
    className="absolute inset-0 size-full"
    viewBox={`0 0 ${FLOOR_IMAGE.width} ${FLOOR_IMAGE.height}`}
    preserveAspectRatio="none"
    shapeRendering="crispEdges"
    style={{ zIndex: POOL_TOP_DEPTH }}
  >
    <polygon points={toPoints([...POOL_ART.cloth])} fill={POOL_COLOURS.cloth} />
    {POOL_ART.pockets.map((pocket, i) => (
      <rect key={i} x={pocket.x - 1.5} y={pocket.y - 1} width={3} height={2} fill={POOL_COLOURS.pocket} />
    ))}
    {Array.from({ length: POOL_BALL_COUNT }, (_, i) => (
      <rect key={`ball-${i}`} ref={keepBall(i)} width={POOL_BALL_PX} height={POOL_BALL_PX} fill={poolBallColour(i)} />
    ))}
  </svg>
);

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
  const paddles = useRef(new Map<AvatarId, PaddleParts>());
  const balls = useRef(new Map<number, BallParts>());
  const calls = useRef(new Map<number, SVGTextElement>());
  const bubbles = useRef(new Map<AvatarId, HTMLSpanElement>());
  const tv = useRef<HTMLCanvasElement>(null);
  const dartCorner = useRef<HTMLCanvasElement>(null);
  const flyingDart = useRef<HTMLSpanElement>(null);
  const tablePaddles = useRef(new Map<AvatarId, TablePaddleParts>());
  const tableBall = useRef(new Map<'ball', TableBallParts>());
  const poolBalls = useRef(new Map<number, SVGRectElement>());
  const cues = useRef(new Map<AvatarId, CueParts>());
  const cueParts = useRef(new Map<AvatarId, Partial<CueParts>>());

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const crowd = startCrowd(performance.now());
    let last = performance.now();
    let tickId = 0;
    const openness = new Map(DOORS.map((door) => [door.id, 0]));
    const courts = startCourts();
    const chats = startChats();
    const tableTennis = startTableTennis();
    const billiards = startBilliards();
    const darts = startDarts();
    let drawnDarts = -1;
    let fight: Fight | undefined;
    let fighterSheet: SpriteSheet | undefined;
    const sheetImage = new Image();
    sheetImage.onload = () => {
      const reader = document.createElement('canvas').getContext('2d');
      if (!reader) return;
      reader.canvas.width = sheetImage.width;
      reader.canvas.height = sheetImage.height;
      reader.drawImage(sheetImage, 0, 0);
      const { data, width, height } = reader.getImageData(0, 0, sheetImage.width, sheetImage.height);
      fighterSheet = { pixels: data, width, height };
    };
    sheetImage.src = PS5_FIGHTER_SHEET.src;

    const tick = (now: number) => {
      const elapsed = Math.min(now - last, 250);
      last = now;
      stepCrowd(crowd, now, elapsed, motion.matches);
      stepCourts(courts, crowd, now, elapsed, motion.matches);
      stepChats(chats, crowd, now);
      stepTableTennis(tableTennis, crowd, now, elapsed, motion.matches);
      stepBilliards(billiards, crowd, now, elapsed, motion.matches);
      const aimedCue = cueOf(billiards, now, motion.matches);
      drawPoolBalls(poolBalls.current, billiards);
      stepDarts(darts, crowd, now, elapsed, motion.matches);
      crowd.forEach((walker) => {
        const bubble = bubbles.current.get(walker.id);
        if (bubble) drawBubble(bubble, walker, lineOf(chats, walker.id, now) ?? dartsLineOf(darts, walker.id, now), motion.matches);
        const { body, frame, shadow } = sprites.current.get(walker.id) ?? {};
        if (body && frame && shadow) drawWalker({ body, frame, shadow }, walker, now, motion.matches);
        const parts = smoke.current.get(walker.id);
        if (parts) drawSmoke(parts, walker, now, motion.matches);
        const paddle = paddles.current.get(walker.id);
        if (paddle) drawPaddle(paddle, isPlaying(walker) ? paddleAt(courts, walker, now, motion.matches) : undefined);
        const cue = cues.current.get(walker.id);
        if (cue) drawCue(cue, walker, aimedCue);
        const tablePaddle = tablePaddles.current.get(walker.id);
        if (tablePaddle) drawTablePaddle(tablePaddle, isPlayingTableTennis(walker) ? tablePaddleAt(tableTennis, walker, now, motion.matches) : undefined);
      });
      drawTableBall(tableBall.current.get('ball') ?? {}, tableTennisBall(tableTennis, now) ?? keepyUpBall(crowd, now, motion.matches));
      // The dart cabinet is redrawn only when the board or the chalk changes.
      const cornerCtx = dartCorner.current?.getContext('2d');
      if (cornerCtx && drawnDarts !== darts.version) {
        drawDartCorner(cornerCtx, cornerOf(darts));
        drawnDarts = darts.version;
      }
      const dart = flyingDart.current;
      const inAir = dartInFlight(darts, now);
      if (dart) {
        dart.style.visibility = inAir ? 'visible' : 'hidden';
        if (inAir) {
          const ground = { x: inAir.x, y: inAir.y };
          const at = projectRaisedToImagePx(ground, inAir.z);
          dart.style.left = share(at.x, FLOOR_IMAGE.width);
          dart.style.top = share(at.y, FLOOR_IMAGE.height);
          dart.style.zIndex = depthOf(ground);
        }
      }
      if (tv.current) fight = drawPs5(tv.current, fighterSheet, fight, crowd.some(isGaming), now, motion.matches);
      callsOf(courts, crowd, now).forEach((call, court) => drawCall(calls.current.get(court), call));
      publishCourtScores(COURTS.map((_, court) => scoreOf(courts, court)));
      const flying = ballsOf(courts, crowd, now);
      balls.current.forEach(({ ball, shadow }, court) => {
        const flight = flying.find((one) => one.court === court);
        [ball, shadow].forEach((part) => part && (part.style.visibility = flight ? 'visible' : 'hidden'));
        if (!flight || !ball || !shadow) return;
        const up = projectRaisedToImagePx(flight.point, flight.heightM);
        const down = projectRaisedToImagePx(flight.point, 0);
        ball.style.left = share(up.x, FLOOR_IMAGE.width);
        ball.style.top = share(up.y, FLOOR_IMAGE.height);
        shadow.style.left = share(down.x, FLOOR_IMAGE.width);
        shadow.style.top = share(down.y, FLOOR_IMAGE.height);
        ball.style.zIndex = depthOf(flight.point);
        shadow.style.zIndex = depthOf(flight.point);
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

  const keepPaddle = (id: AvatarId, part: keyof PaddleParts) => (element: HTMLSpanElement | null) => {
    paddles.current.set(id, { ...paddles.current.get(id), [part]: element ?? undefined });
  };

  const keepTablePaddle = (id: AvatarId, part: keyof TablePaddleParts) => (element: HTMLSpanElement | null) => {
    tablePaddles.current.set(id, { ...tablePaddles.current.get(id), [part]: element ?? undefined });
  };

  const keepPoolBall = (index: number) => (element: SVGRectElement | null) => {
    if (element) poolBalls.current.set(index, element);
    else poolBalls.current.delete(index);
  };

  const keepCue = <K extends keyof CueParts>(id: AvatarId, part: K) => (element: CueParts[K] | null) => {
    const parts = cueParts.current.get(id) ?? {};
    if (element) parts[part] = element;
    else delete parts[part];
    cueParts.current.set(id, parts);
    const { svg, shaft, butt } = parts;
    if (svg && shaft && butt) cues.current.set(id, { svg, shaft, butt });
    else cues.current.delete(id);
  };

  const keepBall = (court: number, part: keyof BallParts) => (element: HTMLSpanElement | null) => {
    balls.current.set(court, { ...balls.current.get(court), [part]: element ?? undefined });
  };

  const keepBubble = (id: AvatarId) => (element: HTMLSpanElement | null) => {
    if (element) bubbles.current.set(id, element);
    else bubbles.current.delete(id);
  };

  const keepCall = (court: number) => (element: SVGTextElement | null) => {
    if (element) calls.current.set(court, element);
    else calls.current.delete(court);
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
      {/* The dart cabinet hangs on the back wall too, behind everyone. */}
      <canvas
        ref={dartCorner}
        width={DART_CORNER_BOX.width}
        height={DART_CORNER_BOX.height}
        className="absolute [image-rendering:pixelated]"
        style={{
          left: share(DART_CORNER_BOX.x, FLOOR_IMAGE.width),
          top: share(DART_CORNER_BOX.y, FLOOR_IMAGE.height),
          width: share(DART_CORNER_BOX.width, FLOOR_IMAGE.width),
          height: share(DART_CORNER_BOX.height, FLOOR_IMAGE.height),
          zIndex: 1,
        }}
      />
      {/* A dart in the air: yellow flight behind, dark barrel ahead, flying up towards the board. */}
      <span
        ref={flyingDart}
        className="invisible absolute -translate-x-full"
        style={{
          width: share(4, FLOOR_IMAGE.width),
          height: share(2, FLOOR_IMAGE.height),
          background: `linear-gradient(to right, ${DART_COLOURS.flight} 50%, ${DART_COLOURS.barrel} 50%)`,
        }}
      />
      {/* The TV is on the back wall: behind everyone, so it goes first at the bottom of the stack. */}
      <canvas
        ref={tv}
        width={PS5_CANVAS.width}
        height={PS5_CANVAS.height}
        className="absolute [image-rendering:pixelated]"
        style={{
          left: share(PS5_SCREEN.x, FLOOR_IMAGE.width),
          top: share(PS5_SCREEN.y, FLOOR_IMAGE.height),
          width: share(PS5_CANVAS.width, FLOOR_IMAGE.width),
          height: share(PS5_CANVAS.height, FLOOR_IMAGE.height),
          zIndex: 0,
          visibility: 'hidden',
        }}
      />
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
          {/* The paddle: its colours are set each frame from the player's team. */}
          <span
            ref={keepPaddle(id, 'face')}
            className="invisible absolute border-solid"
            style={{
              width: framePercent(PADDLE_SIZE.width),
              height: framePercent(PADDLE_SIZE.height),
              borderWidth: `${SPRITE_SCALE / 2}px`,
            }}
          />
          <span ref={keepPaddle(id, 'grip')} className="invisible absolute" style={{ width: framePercent(1), height: framePercent(2), background: PADDLE_GRIP }} />
          {/* The table-tennis paddle: red rubber on a short wooden handle. */}
          <span
            ref={keepTablePaddle(id, 'face')}
            className="invisible absolute border-solid"
            style={{
              width: framePercent(TABLE_PADDLE_SIZE.width),
              height: framePercent(TABLE_PADDLE_SIZE.height),
              background: TABLE_PADDLE.face,
              borderColor: TABLE_PADDLE.edge,
              borderWidth: `${SPRITE_SCALE / 2}px`,
            }}
          />
          <span ref={keepTablePaddle(id, 'handle')} className="invisible absolute" style={{ width: framePercent(1), height: framePercent(2), background: TABLE_PADDLE.handle }} />
          {Array.from({ length: PUFF_COUNT }, (_, i) => (
            <span key={i} ref={keepSmoke(id, i)} className="invisible absolute bg-[#eef1f3] outline outline-1 outline-[#b9c1c7]/40" />
          ))}
        </span>
      ))}
      {[0, 1].map((court) => (
        <span key={`ball-${court}`}>
          <span
            ref={keepBall(court, 'shadow')}
            className="invisible absolute -translate-x-1/2 -translate-y-1/2 bg-black/30"
            style={{ width: share(BALL_PX * 1.2, FLOOR_IMAGE.width), height: share(BALL_PX * 0.5, FLOOR_IMAGE.height), clipPath: PIXEL_OVAL }}
          />
          <span
            ref={keepBall(court, 'ball')}
            className="invisible absolute -translate-x-1/2 -translate-y-1/2"
            style={{ width: share(BALL_PX, FLOOR_IMAGE.width), height: share(BALL_PX, FLOOR_IMAGE.height), background: BALL_COLOUR, clipPath: PIXEL_OVAL }}
          />
        </span>
      ))}
      <TableTennisTable />
      <PoolTable keepBall={keepPoolBall} />
      {AVATAR_IDS.map((id) => (
        <svg
          key={`cue-${id}`}
          ref={keepCue(id, 'svg')}
          className="invisible absolute inset-0 size-full"
          viewBox={`0 0 ${FLOOR_IMAGE.width} ${FLOOR_IMAGE.height}`}
          preserveAspectRatio="none"
        >
          <line ref={keepCue(id, 'shaft')} stroke={POOL_COLOURS.shaft} strokeWidth={1} strokeLinecap="round" />
          <line ref={keepCue(id, 'butt')} stroke={POOL_COLOURS.butt} strokeWidth={1.4} strokeLinecap="round" />
        </svg>
      ))}
      <span
        ref={(element) => {
          tableBall.current.set('ball', { ...tableBall.current.get('ball'), shadow: element ?? undefined });
        }}
        className="invisible absolute -translate-x-1/2 -translate-y-1/2 bg-black/30"
        style={{ width: share(TABLE_BALL_PX * 1.5, FLOOR_IMAGE.width), height: share(TABLE_BALL_PX * 0.6, FLOOR_IMAGE.height), clipPath: PIXEL_OVAL }}
      />
      <span
        ref={(element) => {
          tableBall.current.set('ball', { ...tableBall.current.get('ball'), ball: element ?? undefined });
        }}
        className="invisible absolute -translate-x-1/2 -translate-y-1/2"
        style={{ width: share(TABLE_BALL_PX, FLOOR_IMAGE.width), height: share(TABLE_BALL_PX, FLOOR_IMAGE.height), background: TABLE_BALL_COLOUR }}
      />
      {CALL_POSTS.map((_, index) => (
        <CallPost key={`call-${index}`} index={index} keepCall={keepCall} />
      ))}
      {/* What people are saying, above everyone on the floor. */}
      {AVATAR_IDS.map((id) => (
        <span
          key={`bubble-${id}`}
          ref={keepBubble(id)}
          className="invisible absolute z-[100000] -mt-2 -translate-x-2 -translate-y-full bg-foreground px-1.5 py-0.5 text-xs whitespace-nowrap text-background shadow-[2px_2px_0_0_var(--background)] after:absolute after:top-full after:left-1 after:size-2 after:bg-foreground after:content-[''] after:[clip-path:polygon(0_0,100%_0,100%_50%,50%_50%,50%_100%,0_100%)]"
        />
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
