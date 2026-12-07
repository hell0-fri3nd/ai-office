import type { Walker } from './office-life';

// The rest area's TV runs a fighting game while someone sits at the PS5: two fighters trade punches,
// kicks and energy blasts under health bars and a round clock, until one is knocked out.

// The TV's screen on the floor image. It hangs on the back wall, so each column sits half a pixel
// lower than the one before it, rounded up, like the art.
export const PS5_SCREEN = { x: 1692, y: 415, width: 71, height: 51 } as const;
const SHEAR_PX = Math.ceil((PS5_SCREEN.width - 1) / 2);
export const PS5_CANVAS = { width: PS5_SCREEN.width, height: PS5_SCREEN.height + SHEAR_PX } as const;

export const isGaming = (walker: Walker) => walker.spot.activity === 'ps5' && !walker.isWalking;

type Rgb = readonly [number, number, number];

const rgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const COLOUR = {
  skyTop: rgb('#1b1533'),
  skyMid: rgb('#2c2150'),
  skyLow: rgb('#4a2c5e'),
  horizon: rgb('#8a3f5c'),
  moon: rgb('#f4e9c8'),
  skyline: rgb('#120d22'),
  window: rgb('#f6c453'),
  string: rgb('#0d0a18'),
  lantern: rgb('#d9433b'),
  lanternGlow: rgb('#f6c453'),
  stageEdge: rgb('#a06a40'),
  stage: rgb('#7a4a2c'),
  plank: rgb('#5e381f'),
  shadow: rgb('#4a2c18'),
  hudFrame: rgb('#0d0b14'),
  health: rgb('#f5c542'),
  damage: rgb('#b8322a'),
  text: rgb('#ffffff'),
  textEdge: rgb('#1a0f08'),
  banner: rgb('#ffd23f'),
  bannerEdge: rgb('#7a1d12'),
  spark: rgb('#fff6b0'),
  sparkEdge: rgb('#ff9a3c'),
  blockSpark: rgb('#9fe7ff'),
  flash: rgb('#ffffff'),
} as const;

// The two fighters, Kai (teal gi) and Brick (red gloves), come from a sprite sheet: one row each,
// facing right, 28 × 28 frames with the feet on row 25 and the body centred on column 12.
export const PS5_FIGHTER_SHEET = { src: '/assets/objects/ps5-fighters.png', frame: 28, feetRow: 25, centreColumn: 12 } as const;

const SHEET_COLUMNS = [
  'idle1', 'idle2', 'walk1', 'walk2', 'punch1', 'punch2', 'kick1', 'kick2', 'cast1', 'cast2', 'hit', 'block', 'down', 'win1', 'win2',
] as const;

type SheetFrame = (typeof SHEET_COLUMNS)[number];

export type SpriteSheet = { pixels: Uint8ClampedArray; width: number; height: number };

type Pose = 'idle' | 'step' | 'punch' | 'kick' | 'cast' | 'hit' | 'block' | 'down' | 'win';

// Each pose plays its frames in turn: attacks wind up for one beat then strike; idle and victory sway.
const POSE_FRAMES: Record<Pose, { frames: readonly SheetFrame[]; everyMs: number; loops: boolean }> = {
  idle: { frames: ['idle1', 'idle2'], everyMs: 420, loops: true },
  step: { frames: ['walk1', 'walk2'], everyMs: 100, loops: false },
  punch: { frames: ['punch1', 'punch2'], everyMs: 80, loops: false },
  kick: { frames: ['kick1', 'kick2'], everyMs: 90, loops: false },
  cast: { frames: ['cast1', 'cast2'], everyMs: 140, loops: false },
  hit: { frames: ['hit'], everyMs: 1, loops: false },
  block: { frames: ['block'], everyMs: 1, loops: false },
  down: { frames: ['down'], everyMs: 1, loops: false },
  win: { frames: ['win1', 'win2'], everyMs: 300, loops: true },
};

const FEET_ROW = 46;
// Each fighter's x is the left of a 16 px stand-in box; the body's middle is 8 px in.
const BODY_HALF = 8;
// The punching fist and kicking foot reach this far in front of the body's middle.
const STRIKE_REACH_PX = 10;

const SIDE_COLOURS = [
  { orb: rgb('#4fd4ff'), orbCore: rgb('#e8fbff') },
  { orb: rgb('#ff9a3c'), orbCore: rgb('#fff1c2') },
] as const;

type Fighter = { x: number; hp: number; shownHp: number; pose: Pose; poseSince: number; poseUntil: number; flashUntil: number };
type Orb = { owner: 0 | 1; x: number };
type Spark = { x: number; y: number; until: number; isBlock: boolean };

export type Fight = {
  fighters: [Fighter, Fighter];
  phase: 'intro' | 'fight' | 'over';
  phaseUntil: number;
  clock: number;
  nextSecondAt: number;
  nextMoveAt: number;
  lastStepAt: number;
  orb?: Orb;
  sparks: Spark[];
};

const FULL_HP = 100;
const ROUND_SECONDS = 99;
const INTRO_MS = 1400;
const KO_MS = 3200;
const START_X = [14, 42] as const;
const MIN_GAP = 9;
const PUNCH_REACH = 14;
const KICK_REACH = 15;
const ORB_SPEED_PX_PER_MS = 0.05;
const HP_DRAIN_PER_MS = 0.03;
const DAMAGE = { punch: 7, kick: 11, orb: 12, blocked: 2 } as const;

const between = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const freshFighter = (x: number): Fighter => ({ x, hp: FULL_HP, shownHp: FULL_HP, pose: 'idle', poseSince: 0, poseUntil: 0, flashUntil: 0 });

export const startFight = (now: number): Fight => ({
  fighters: [freshFighter(START_X[0]), freshFighter(START_X[1])],
  phase: 'intro',
  phaseUntil: now + INTRO_MS,
  clock: ROUND_SECONDS,
  nextSecondAt: now + INTRO_MS + 1000,
  nextMoveAt: now + INTRO_MS,
  lastStepAt: now,
  sparks: [],
});

// One frame from the middle of a round, for viewers who ask for less motion.
export const stillFight = (now: number): Fight => {
  const fight = startFight(now);
  fight.phase = 'fight';
  fight.clock = 62;
  fight.fighters = [
    { ...freshFighter(22), hp: 64, shownHp: 64, pose: 'kick', poseSince: -Infinity, poseUntil: Infinity },
    { ...freshFighter(36), hp: 41, shownHp: 41, pose: 'hit', poseSince: -Infinity, poseUntil: Infinity },
  ];
  fight.sparks = [{ x: 22 + BODY_HALF + STRIKE_REACH_PX, y: FEET_ROW - 12, until: Infinity, isBlock: false }];
  return fight;
};

const setPose = (fighter: Fighter, pose: Pose, now: number, until: number) => {
  fighter.pose = pose;
  fighter.poseSince = now;
  fighter.poseUntil = until;
};

const keepApart = ([left, right]: Fight['fighters']) => {
  left.x = clamp(left.x, 1, right.x - MIN_GAP);
  right.x = clamp(right.x, left.x + MIN_GAP, PS5_SCREEN.width - 2 * BODY_HALF - 1);
};

const knockOut = (fight: Fight, loser: 0 | 1, now: number) => {
  fight.phase = 'over';
  fight.phaseUntil = now + KO_MS;
  fight.orb = undefined;
  setPose(fight.fighters[loser], 'down', now, Infinity);
  setPose(fight.fighters[loser === 0 ? 1 : 0], 'win', now, Infinity);
};

// The defender takes the blow or blocks it; a clean hit flashes them and knocks them back.
const land = (fight: Fight, defender: 0 | 1, damage: number, spark: { x: number; y: number }, now: number) => {
  const target = fight.fighters[defender];
  const isBlock = Math.random() < 0.25;
  target.hp = Math.max(0, target.hp - (isBlock ? DAMAGE.blocked : damage));
  setPose(target, isBlock ? 'block' : 'hit', now, now + 320);
  if (!isBlock) {
    target.flashUntil = now + 90;
    target.x += defender === 0 ? -2 : 2;
    keepApart(fight.fighters);
  }
  fight.sparks.push({ ...spark, until: now + 160, isBlock });
  if (target.hp === 0) knockOut(fight, defender, now);
};

const act = (fight: Fight, attacker: 0 | 1, now: number) => {
  const self = fight.fighters[attacker];
  if (self.pose !== 'idle') return;
  const defender = attacker === 0 ? 1 : 0;
  const forward = attacker === 0 ? 1 : -1;
  const gap = fight.fighters[1].x - fight.fighters[0].x;
  const front = self.x + BODY_HALF + forward * STRIKE_REACH_PX;

  if (gap > KICK_REACH) {
    if (!fight.orb && Math.random() < 0.35) {
      setPose(self, 'cast', now, now + 380);
      fight.orb = { owner: attacker, x: attacker === 0 ? self.x + 2 * BODY_HALF : self.x - 4 };
      return;
    }
    self.x += forward * 3;
    keepApart(fight.fighters);
    setPose(self, 'step', now, now + 200);
    return;
  }

  if (gap < MIN_GAP + 2 && Math.random() < 0.3) {
    self.x -= forward * 3;
    keepApart(fight.fighters);
    setPose(self, 'step', now, now + 200);
    return;
  }

  const kind = gap > PUNCH_REACH || Math.random() < 0.45 ? 'kick' : 'punch';
  setPose(self, kind, now, now + 260);
  land(fight, defender, DAMAGE[kind], { x: front, y: FEET_ROW - (kind === 'kick' ? 12 : 16) }, now);
};

const moveOrb = (fight: Fight, elapsed: number, now: number) => {
  const { orb } = fight;
  if (!orb) return;
  const forward = orb.owner === 0 ? 1 : -1;
  orb.x += forward * ORB_SPEED_PX_PER_MS * elapsed;
  const defender = orb.owner === 0 ? 1 : 0;
  const target = fight.fighters[defender];
  const isThere = forward > 0 ? orb.x + 4 >= target.x + 5 : orb.x <= target.x + 10;
  if (!isThere) return;
  fight.orb = undefined;
  land(fight, defender, DAMAGE.orb, { x: Math.round(orb.x) + (forward > 0 ? 3 : 0), y: FEET_ROW - 13 }, now);
};

export const stepFight = (fight: Fight, now: number) => {
  const elapsed = Math.min(now - fight.lastStepAt, 100);
  fight.lastStepAt = now;

  fight.fighters.forEach((fighter) => {
    if (now >= fighter.poseUntil && fighter.pose !== 'idle') setPose(fighter, 'idle', now, Infinity);
    fighter.shownHp = Math.max(fighter.hp, fighter.shownHp - HP_DRAIN_PER_MS * elapsed);
  });
  fight.sparks = fight.sparks.filter((spark) => spark.until > now);

  if (fight.phase === 'intro' && now >= fight.phaseUntil) fight.phase = 'fight';
  if (fight.phase === 'over' && now >= fight.phaseUntil) Object.assign(fight, startFight(now));
  if (fight.phase !== 'fight') return;

  if (now >= fight.nextSecondAt) {
    fight.clock -= 1;
    fight.nextSecondAt += 1000;
    if (fight.clock === 0) {
      const [left, right] = fight.fighters;
      knockOut(fight, left.hp <= right.hp ? 0 : 1, now);
      return;
    }
  }

  moveOrb(fight, elapsed, now);
  if (fight.phase === 'fight' && now >= fight.nextMoveAt) {
    act(fight, Math.random() < 0.5 ? 0 : 1, now);
    fight.nextMoveAt = now + between(450, 1000);
  }
};

// 3 × 5 pixel glyphs for the clock and the banners.
const GLYPHS: Record<string, string> = {
  '0': '111101101101111',
  '1': '010110010010111',
  '2': '111001111100111',
  '3': '111001111001111',
  '4': '101101111001001',
  '5': '111100111001111',
  '6': '111100111101111',
  '7': '111001001001001',
  '8': '111101111101111',
  '9': '111101111001111',
  F: '111100110100100',
  I: '111010010010111',
  G: '111100101101111',
  H: '101101111101101',
  T: '111010010010010',
  K: '101101110101101',
  O: '111101101101111',
};

type Canvas = { pixels: Uint8ClampedArray; width: number; height: number };

const newCanvas = (): Canvas => ({
  pixels: new Uint8ClampedArray(PS5_SCREEN.width * PS5_SCREEN.height * 4),
  width: PS5_SCREEN.width,
  height: PS5_SCREEN.height,
});

const fillRect = ({ pixels, width, height }: Canvas, x: number, y: number, w: number, h: number, colour: Rgb) => {
  for (let row = Math.max(0, y); row < Math.min(height, y + h); row += 1) {
    for (let col = Math.max(0, x); col < Math.min(width, x + w); col += 1) {
      const i = (row * width + col) * 4;
      pixels[i] = colour[0];
      pixels[i + 1] = colour[1];
      pixels[i + 2] = colour[2];
      pixels[i + 3] = 255;
    }
  }
};

const drawText = (canvas: Canvas, text: string, centreX: number, top: number, scale: number, colour: Rgb, edge?: Rgb) => {
  const width = text.length * 4 * scale - scale;
  const left = Math.round(centreX - width / 2);
  const paint = (dx: number, dy: number, ink: Rgb) =>
    [...text].forEach((char, index) => {
      [...(GLYPHS[char] ?? '')].forEach((bit, cell) => {
        if (bit !== '1') return;
        const x = left + index * 4 * scale + (cell % 3) * scale + dx;
        const y = top + Math.floor(cell / 3) * scale + dy;
        fillRect(canvas, x, y, scale, scale, ink);
      });
    });
  if (edge) [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]].forEach(([dx, dy]) => paint(dx, dy, edge));
  paint(0, 0, colour);
};

const paintStage = () => {
  const canvas = newCanvas();
  const bands: [number, number, Rgb][] = [
    [0, 16, COLOUR.skyTop],
    [16, 12, COLOUR.skyMid],
    [28, 8, COLOUR.skyLow],
    [36, 8, COLOUR.horizon],
  ];
  bands.forEach(([top, h, colour]) => fillRect(canvas, 0, top, PS5_SCREEN.width, h, colour));
  fillRect(canvas, 53, 10, 4, 5, COLOUR.moon);
  fillRect(canvas, 52, 11, 6, 3, COLOUR.moon);

  // Rooftops on the skyline, a few lit windows.
  const roofs: [number, number, number, number][] = [
    [0, 29, 14, 15],
    [22, 32, 18, 12],
    [46, 27, 12, 17],
    [61, 33, 10, 11],
  ];
  roofs.forEach(([x, top, w, h]) => {
    fillRect(canvas, x, top, w, 1, COLOUR.skyline);
    fillRect(canvas, x + 1, top + 1, w - 2, h, COLOUR.skyline);
    fillRect(canvas, x - 1, top + 2, w + 2, 1, COLOUR.skyline);
  });
  [[4, 34], [9, 37], [27, 36], [50, 31], [53, 36], [64, 37]].forEach(([x, y]) => fillRect(canvas, x, y, 1, 1, COLOUR.window));

  // A string of paper lanterns across the stage.
  fillRect(canvas, 0, 19, PS5_SCREEN.width, 1, COLOUR.string);
  [8, 25, 42, 59].forEach((x) => {
    fillRect(canvas, x, 20, 3, 4, COLOUR.lantern);
    fillRect(canvas, x + 1, 21, 1, 2, COLOUR.lanternGlow);
  });

  fillRect(canvas, 0, 44, PS5_SCREEN.width, 7, COLOUR.stage);
  fillRect(canvas, 0, 44, PS5_SCREEN.width, 1, COLOUR.stageEdge);
  fillRect(canvas, 0, 47, PS5_SCREEN.width, 1, COLOUR.plank);
  fillRect(canvas, 0, 50, PS5_SCREEN.width, 1, COLOUR.plank);
  [6, 20, 37, 51, 66].forEach((x) => fillRect(canvas, x, 45, 1, 2, COLOUR.plank));
  [13, 29, 44, 59].forEach((x) => fillRect(canvas, x, 48, 1, 2, COLOUR.plank));
  return canvas;
};

let stage: Canvas | undefined;

// Health bars fill from the outer edges; the red part is damage still draining away.
const drawHud = (canvas: Canvas, fight: Fight) => {
  const BAR = { width: 27, top: 3 } as const;
  fight.fighters.forEach((fighter, side) => {
    const frameX = side === 0 ? 2 : PS5_SCREEN.width - BAR.width - 4;
    fillRect(canvas, frameX, BAR.top - 1, BAR.width + 2, 4, COLOUR.hudFrame);
    const shown = Math.round((fighter.shownHp / FULL_HP) * BAR.width);
    const health = Math.round((fighter.hp / FULL_HP) * BAR.width);
    const innerX = frameX + 1;
    const from = (length: number) => (side === 0 ? innerX : innerX + BAR.width - length);
    fillRect(canvas, from(shown), BAR.top, shown, 2, COLOUR.damage);
    fillRect(canvas, from(health), BAR.top, health, 2, COLOUR.health);
  });
  drawText(canvas, String(fight.clock).padStart(2, '0'), PS5_SCREEN.width / 2, 2, 1, COLOUR.text, COLOUR.textEdge);
};

const frameAt = ({ pose, poseSince }: Fighter, now: number): SheetFrame => {
  const { frames, everyMs, loops } = POSE_FRAMES[pose];
  const step = Math.floor(Math.max(0, now - poseSince) / everyMs);
  return frames[loops ? step % frames.length : Math.min(step, frames.length - 1)];
};

// Copies one sheet frame onto the screen; the right-hand fighter is mirrored to face left.
const drawFighter = (canvas: Canvas, sheet: SpriteSheet, fighter: Fighter, side: 0 | 1, now: number) => {
  const { frame, feetRow, centreColumn } = PS5_FIGHTER_SHEET;
  const centre = fighter.x + BODY_HALF;
  fillRect(canvas, centre - 5, FEET_ROW + 1, 10, 1, COLOUR.shadow);
  const isFlash = now < fighter.flashUntil;
  const sheetX = SHEET_COLUMNS.indexOf(frameAt(fighter, now)) * frame;
  const sheetY = side * frame;
  const left = side === 0 ? centre - centreColumn : centre - (frame - 1 - centreColumn);
  const top = FEET_ROW - feetRow;
  for (let row = 0; row < frame; row += 1) {
    for (let col = 0; col < frame; col += 1) {
      const sourceCol = side === 0 ? col : frame - 1 - col;
      const i = ((sheetY + row) * sheet.width + sheetX + sourceCol) * 4;
      if (sheet.pixels[i + 3] === 0) continue;
      const colour: Rgb = isFlash ? COLOUR.flash : [sheet.pixels[i], sheet.pixels[i + 1], sheet.pixels[i + 2]];
      fillRect(canvas, left + col, top + row, 1, 1, colour);
    }
  }
};

const drawOrb = (canvas: Canvas, { owner, x }: Orb) => {
  const { orb, orbCore } = SIDE_COLOURS[owner];
  const left = Math.round(x);
  const top = FEET_ROW - 15;
  fillRect(canvas, left, top + 1, 4, 3, orb);
  fillRect(canvas, left + 1, top, 2, 5, orb);
  fillRect(canvas, left + 1, top + 1, 2, 3, orbCore);
  fillRect(canvas, owner === 0 ? left - 2 : left + 4, top + 2, 2, 1, orb);
};

const drawSpark = (canvas: Canvas, { x, y, isBlock }: Spark) => {
  const edge = isBlock ? COLOUR.blockSpark : COLOUR.sparkEdge;
  fillRect(canvas, x - 2, y, 5, 1, edge);
  fillRect(canvas, x, y - 2, 1, 5, edge);
  fillRect(canvas, x - 1, y - 1, 3, 3, COLOUR.spark);
};

const blinkOn = (now: number) => now % 600 < 400;

const paintFight = (fight: Fight, sheet: SpriteSheet, now: number) => {
  stage ??= paintStage();
  const canvas = { ...stage, pixels: stage.pixels.slice() };
  // Whoever is down is drawn first, so the winner stands over them.
  const order: (0 | 1)[] = fight.fighters[0].pose === 'down' ? [0, 1] : [1, 0];
  order.forEach((side) => drawFighter(canvas, sheet, fight.fighters[side], side, now));
  if (fight.orb) drawOrb(canvas, fight.orb);
  fight.sparks.forEach((spark) => drawSpark(canvas, spark));
  drawHud(canvas, fight);
  if (fight.phase === 'intro' && blinkOn(now)) drawText(canvas, 'FIGHT', PS5_SCREEN.width / 2, 12, 2, COLOUR.banner, COLOUR.bannerEdge);
  if (fight.phase === 'over' && blinkOn(now)) drawText(canvas, 'KO', PS5_SCREEN.width / 2, 11, 3, COLOUR.banner, COLOUR.bannerEdge);
  return canvas;
};

// The flat frame, slanted onto the wall: column c moves down by c / 2, rounded up.
export const drawFight = (context: CanvasRenderingContext2D, fight: Fight, sheet: SpriteSheet, now: number) => {
  const frame = paintFight(fight, sheet, now);
  const image = context.createImageData(PS5_CANVAS.width, PS5_CANVAS.height);
  for (let col = 0; col < frame.width; col += 1) {
    const drop = Math.ceil(col / 2);
    for (let row = 0; row < frame.height; row += 1) {
      const from = (row * frame.width + col) * 4;
      const to = ((row + drop) * PS5_CANVAS.width + col) * 4;
      image.data.set(frame.pixels.subarray(from, from + 4), to);
    }
  }
  context.putImageData(image, 0, 0);
};
