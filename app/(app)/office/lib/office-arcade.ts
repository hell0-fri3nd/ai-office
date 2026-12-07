import type { SpriteSheet } from './office-ps5';

// The four arcade cabinets each run their own game in demo mode, playing itself: Stack Drop (falling
// blocks), Star Swarm (a shooter), Beat Lanes (notes falling to pads) and Snake Trail.

// Each screen is 18 × 15 px on the floor image, drawn on a grid twice as fine so the sprites read.
// The cabinets face the viewer's left, so each column sits half a pixel lower than the one before it.
const SCREEN_PX = { width: 18, height: 15 } as const;
const W = SCREEN_PX.width * 2;
const H = SCREEN_PX.height * 2;
const SHEAR = W / 2;
export const ARCADE_CANVAS = { width: W, height: H + SHEAR, imageWidth: SCREEN_PX.width, imageHeight: (H + SHEAR) / 2 } as const;

export const ARCADE_GAMES = ['stack', 'shooter', 'lanes', 'snake'] as const;
export type ArcadeGameId = (typeof ARCADE_GAMES)[number];

// Top-left corner of each screen on the floor image, left to right.
export const ARCADE_SCREENS: Record<ArcadeGameId, { x: number; y: number }> = {
  stack: { x: 1773, y: 495 },
  shooter: { x: 1796, y: 510 },
  lanes: { x: 1819, y: 520 },
  snake: { x: 1846, y: 533 },
};

const SHEET_FRAMES = {
  stack: { width: 3, height: 3, names: ['yellow', 'cyan', 'pink', 'green', 'violet', 'flash'] },
  shooter: { width: 5, height: 5, names: ['ship1', 'ship2', 'crab1', 'crab2', 'bug1', 'bug2', 'shot', 'bomb', 'boom1', 'boom2', 'boom3'] },
  lanes: { width: 5, height: 3, names: ['pink', 'blue', 'yellow', 'green', 'pad', 'padLit', 'burst1', 'burst2'] },
  snake: { width: 3, height: 3, names: ['headRight', 'headLeft', 'headUp', 'headDown', 'body', 'apple1', 'apple2', 'spark1', 'spark2'] },
} as const;

type FrameName<G extends ArcadeGameId> = (typeof SHEET_FRAMES)[G]['names'][number];

export const arcadeSheetSrc = (game: ArcadeGameId) => `/assets/objects/arcade-${game}.png`;

export type ArcadeSheets = Partial<Record<ArcadeGameId, SpriteSheet>>;

type Rgb = readonly [number, number, number];

const rgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

const COLOUR = {
  stackScreen: rgb('#14121e'),
  stackFrame: rgb('#463278'),
  stackWell: rgb('#1c1634'),
  stackText: rgb('#ffd64a'),
  space: rgb('#080a1e'),
  starNear: rgb('#c8d2ff'),
  starFar: rgb('#505a8c'),
  shooterText: rgb('#6ee6dc'),
  lanesScreen: rgb('#1e0818'),
  lane: rgb('#300e28'),
  lanesBar: rgb('#a03282'),
  lanesText: rgb('#f06ebe'),
  snakeScreen: rgb('#0a2218'),
  snakeTile: rgb('#0e2a1e'),
  snakeLine: rgb('#285a3c'),
  snakeText: rgb('#78dc5a'),
} as const;

type Canvas = { pixels: Uint8ClampedArray; width: number; height: number };

const fillRect = ({ pixels, width, height }: Canvas, x: number, y: number, w: number, h: number, colour: Rgb) => {
  const left = Math.round(x);
  const top = Math.round(y);
  for (let row = Math.max(0, top); row < Math.min(height, top + h); row += 1) {
    for (let col = Math.max(0, left); col < Math.min(width, left + w); col += 1) {
      const i = (row * width + col) * 4;
      pixels.set([colour[0], colour[1], colour[2], 255], i);
    }
  }
};

const drawFrame = <G extends ArcadeGameId>(canvas: Canvas, sheets: ArcadeSheets, game: G, name: FrameName<G>, x: number, y: number) => {
  const sheet = sheets[game];
  if (!sheet) return;
  const frame = SHEET_FRAMES[game];
  const index = (frame.names as readonly string[]).indexOf(name);
  const left = Math.round(x);
  const top = Math.round(y);
  for (let row = 0; row < frame.height; row += 1) {
    for (let col = 0; col < frame.width; col += 1) {
      const from = (row * sheet.width + index * frame.width + col) * 4;
      const tx = left + col;
      const ty = top + row;
      if (sheet.pixels[from + 3] === 0 || tx < 0 || ty < 0 || tx >= canvas.width || ty >= canvas.height) continue;
      canvas.pixels.set(sheet.pixels.subarray(from, from + 4), (ty * canvas.width + tx) * 4);
    }
  }
};

const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];

const drawNumber = (canvas: Canvas, value: number, x: number, y: number, colour: Rgb) =>
  [...String(value)].forEach((digit, index) =>
    [...DIGITS[Number(digit)]].forEach((bit, cell) => {
      if (bit === '1') fillRect(canvas, x + index * 4 + (cell % 3), y + Math.floor(cell / 3), 1, 1, colour);
    }),
  );

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

type Game = { step: (now: number) => void; paint: (canvas: Canvas, sheets: ArcadeSheets, now: number) => void };

type Cell = readonly [number, number];
const PIECES: readonly (readonly Cell[])[] = [
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
];
const BLOCK_COLOURS = ['yellow', 'cyan', 'pink', 'green', 'violet'] as const;
type BlockColour = (typeof BLOCK_COLOURS)[number];
const WELL = { columns: 8, rows: 8, cell: 3, x: 2, y: 5 } as const;
const DROP_MS = 170;
const CLEAR_MS = 360;

const turn = (cells: readonly Cell[]): Cell[] => cells.map(([x, y]) => [-y, x]);
const settle = (cells: readonly Cell[]): Cell[] => {
  const minX = Math.min(...cells.map(([x]) => x));
  const minY = Math.min(...cells.map(([, y]) => y));
  return cells.map(([x, y]) => [x - minX, y - minY]);
};

const stackDrop = (): Game => {
  const emptyRow = () => Array<BlockColour | null>(WELL.columns).fill(null);
  let grid = Array.from({ length: WELL.rows }, emptyRow);
  let score = 0;
  let next = Math.floor(Math.random() * PIECES.length);
  let piece: { cells: Cell[]; x: number; y: number; colour: BlockColour; targetX: number } | undefined;
  let clearing: { rows: number[]; until: number } | undefined;
  let dropAt = 0;

  const fits = (cells: readonly Cell[], px: number, py: number) =>
    cells.every(([x, y]) => x + px >= 0 && x + px < WELL.columns && y + py < WELL.rows && (y + py < 0 || !grid[y + py][x + px]));

  // Every turn and column is tried; the deepest landing wins, with a little noise so it isn't perfect.
  const plan = (shape: readonly Cell[]) => {
    let best: { cells: Cell[]; x: number; depth: number } | undefined;
    let cells = settle(shape);
    for (let t = 0; t < 4; t += 1, cells = settle(turn(cells))) {
      for (let x = 0; x < WELL.columns; x += 1) {
        if (!fits(cells, x, 0)) continue;
        let y = 0;
        while (fits(cells, x, y + 1)) y += 1;
        const depth = Math.max(...cells.map(([, cy]) => cy + y)) - Math.random() * 0.6;
        if (!best || depth > best.depth) best = { cells, x, depth };
      }
    }
    return best;
  };

  const restart = () => {
    grid = Array.from({ length: WELL.rows }, emptyRow);
    score = 0;
  };

  const spawn = () => {
    const kind = next;
    next = Math.floor(Math.random() * PIECES.length);
    let target = plan(PIECES[kind]);
    if (!target) {
      restart();
      target = plan(PIECES[kind]);
    }
    if (target) piece = { cells: target.cells, x: WELL.columns / 2 - 1, y: -1, colour: BLOCK_COLOURS[kind], targetX: target.x };
  };

  const lock = (now: number) => {
    if (!piece) return;
    const { cells, x, y, colour } = piece;
    cells.forEach(([cx, cy]) => {
      if (cy + y >= 0) grid[cy + y][cx + x] = colour;
    });
    piece = undefined;
    const full = grid.flatMap((row, index) => (row.every(Boolean) ? [index] : []));
    if (full.length) {
      clearing = { rows: full, until: now + CLEAR_MS };
      score += full.length * 10;
    }
    if (grid[0].some(Boolean)) restart();
  };

  const step = (now: number) => {
    if (clearing) {
      if (now < clearing.until) return;
      clearing.rows.forEach((row) => {
        grid.splice(row, 1);
        grid.unshift(emptyRow());
      });
      clearing = undefined;
    }
    if (!piece) spawn();
    if (!piece || now < dropAt) return;
    dropAt = now + DROP_MS;
    if (piece.x !== piece.targetX) piece.x += Math.sign(piece.targetX - piece.x);
    else if (fits(piece.cells, piece.x, piece.y + 1)) piece.y += 1;
    else lock(now);
  };

  const paint = (canvas: Canvas, sheets: ArcadeSheets, now: number) => {
    fillRect(canvas, 0, 0, W, H, COLOUR.stackScreen);
    fillRect(canvas, WELL.x - 1, WELL.y - 1, WELL.columns * WELL.cell + 2, WELL.rows * WELL.cell + 2, COLOUR.stackFrame);
    fillRect(canvas, WELL.x, WELL.y, WELL.columns * WELL.cell, WELL.rows * WELL.cell, COLOUR.stackWell);
    const isFlashOn = now % 120 < 60;
    grid.forEach((row, r) =>
      row.forEach((colour, c) => {
        if (!colour) return;
        const isClearing = clearing?.rows.includes(r) && isFlashOn;
        drawFrame(canvas, sheets, 'stack', isClearing ? 'flash' : colour, WELL.x + c * WELL.cell, WELL.y + r * WELL.cell);
      }),
    );
    if (piece) {
      const { cells, x, y, colour } = piece;
      cells.forEach(([cx, cy]) => {
        if (cy + y >= 0) drawFrame(canvas, sheets, 'stack', colour, WELL.x + (cx + x) * WELL.cell, WELL.y + (cy + y) * WELL.cell);
      });
    }
    settle(PIECES[next]).forEach(([x, y]) => fillRect(canvas, 28 + x * 2, 7 + y * 2, 2, 2, COLOUR.stackText));
    drawNumber(canvas, score, 2, 0, COLOUR.stackText);
  };

  return { step, paint };
};

type Alien = { x: number; y: number; kind: 'crab' | 'bug' };
type Shot = { x: number; y: number };
type Boom = { x: number; y: number; at: number };
const ALIEN_FRAMES = { crab: ['crab1', 'crab2'], bug: ['bug1', 'bug2'] } as const;
const SHIP_Y = 22;
const SHIP_SPEED = 0.03;
const SHOT_SPEED = 0.05;
const BOMB_SPEED = 0.025;
const FIRE_MS = 420;
const RESPAWN_MS = 1200;
const BOOM_MS = 450;

const starSwarm = (): Game => {
  const stars = Array.from({ length: 14 }, () => ({ x: Math.random() * W, y: Math.random() * H, speed: 0.004 + Math.random() * 0.01 }));
  const ship = { x: 16, isAlive: true, backAt: 0 };
  let swarm: Alien[] = [];
  let shots: Shot[] = [];
  let bombs: Shot[] = [];
  let booms: Boom[] = [];
  let sway = 0;
  let score = 0;
  let fireAt = 0;
  let last = 0;

  const newWave = () => {
    swarm = [0, 1].flatMap((row) => [0, 1, 2, 3, 4].map((col): Alien => ({ x: 3 + col * 6, y: 6 + row * 5, kind: row ? 'bug' : 'crab' })));
  };
  newWave();

  const fly = (now: number, elapsed: number) => {
    const nearest = swarm.reduce<Alien | undefined>((best, alien) => (!best || Math.abs(alien.x + sway - ship.x) < Math.abs(best.x + sway - ship.x) ? alien : best), undefined);
    const danger = bombs.find((bomb) => bomb.y > 16 && Math.abs(bomb.x - (ship.x + 2)) < 3);
    const goal = danger ? ship.x + (danger.x > ship.x + 2 ? -6 : 6) : nearest ? nearest.x + sway : 16;
    const reach = SHIP_SPEED * elapsed;
    ship.x = Math.max(0, Math.min(W - 5, ship.x + Math.max(-reach, Math.min(reach, goal - ship.x))));
    if (nearest && now > fireAt && Math.abs(nearest.x + sway - ship.x) < 2) {
      shots.push({ x: ship.x, y: SHIP_Y - 1 });
      fireAt = now + FIRE_MS;
    }
  };

  const step = (now: number) => {
    const elapsed = last ? Math.min(now - last, 100) : 16;
    last = now;
    stars.forEach((star) => {
      star.y = (star.y + star.speed * elapsed) % H;
    });
    sway = Math.sin(now / 900) * 3;
    if (ship.isAlive) fly(now, elapsed);
    else if (now > ship.backAt) Object.assign(ship, { x: 16, isAlive: true });

    shots.forEach((shot) => (shot.y -= SHOT_SPEED * elapsed));
    bombs.forEach((bomb) => (bomb.y += BOMB_SPEED * elapsed));
    shots = shots.filter((shot) => {
      const hit = swarm.find((alien) => Math.abs(alien.x + sway - shot.x) < 3 && shot.y < alien.y + 4 && shot.y > alien.y - 2);
      if (!hit) return shot.y > -3;
      swarm = swarm.filter((alien) => alien !== hit);
      booms.push({ x: hit.x + sway, y: hit.y, at: now });
      score = (score + 10) % 10000;
      return false;
    });
    if (ship.isAlive && swarm.length && Math.random() < 0.0012 * elapsed) {
      const shooter = pick(swarm);
      bombs.push({ x: shooter.x + sway + 2, y: shooter.y + 4 });
    }
    bombs = bombs.filter((bomb) => {
      const isHit = ship.isAlive && bomb.y > SHIP_Y - 1 && bomb.y < SHIP_Y + 4 && bomb.x >= ship.x && bomb.x <= ship.x + 4;
      if (!isHit) return bomb.y < H;
      Object.assign(ship, { isAlive: false, backAt: now + RESPAWN_MS });
      booms.push({ x: ship.x, y: SHIP_Y - 1, at: now });
      return false;
    });
    booms = booms.filter((boom) => now - boom.at < BOOM_MS);
    if (!swarm.length && !booms.length) newWave();
  };

  const paint = (canvas: Canvas, sheets: ArcadeSheets, now: number) => {
    fillRect(canvas, 0, 0, W, H, COLOUR.space);
    stars.forEach((star) => fillRect(canvas, star.x, star.y, 1, 1, star.speed > 0.009 ? COLOUR.starNear : COLOUR.starFar));
    const isFlapUp = Math.floor(now / 300) % 2 === 1;
    swarm.forEach((alien) => drawFrame(canvas, sheets, 'shooter', ALIEN_FRAMES[alien.kind][isFlapUp ? 1 : 0], alien.x + sway, alien.y));
    shots.forEach((shot) => drawFrame(canvas, sheets, 'shooter', 'shot', shot.x, shot.y));
    bombs.forEach((bomb) => drawFrame(canvas, sheets, 'shooter', 'bomb', bomb.x - 2, bomb.y));
    if (ship.isAlive) drawFrame(canvas, sheets, 'shooter', Math.floor(now / 100) % 2 ? 'ship2' : 'ship1', ship.x, SHIP_Y);
    booms.forEach((boom) => {
      const frame = Math.min(2, Math.max(0, Math.floor((now - boom.at) / 150)));
      drawFrame(canvas, sheets, 'shooter', (['boom1', 'boom2', 'boom3'] as const)[frame], boom.x, boom.y);
    });
    drawNumber(canvas, score, 1, 0, COLOUR.shooterText);
  };

  return { step, paint };
};

const LANE_X = [5, 12, 19, 26] as const;
const LANE_NOTES = ['pink', 'blue', 'yellow', 'green'] as const;
const PAD_Y = 23;
const NOTES_FROM_Y = 5;
const FALL_MS = 1300;
const BEAT_MS = 330;
const HIT_MS = 260;
const MISS_SHOWN_MS = 400;

const beatLanes = (): Game => {
  let notes: { lane: number; hitAt: number; isMiss: boolean; isCounted?: boolean }[] = [];
  let hits: { lane: number; at: number }[] = [];
  let nextBeat = 0;
  let combo = 0;

  const step = (now: number) => {
    // After the tab was hidden, pick the beat up again rather than dropping every missed note at once.
    if (now - nextBeat > FALL_MS) nextBeat = now;
    while (now >= nextBeat) {
      const lane = Math.floor(Math.random() * LANE_X.length);
      notes.push({ lane, hitAt: nextBeat + FALL_MS, isMiss: Math.random() < 0.06 });
      if (Math.random() < 0.25) notes.push({ lane: (lane + 2) % LANE_X.length, hitAt: nextBeat + FALL_MS, isMiss: false });
      nextBeat += Math.random() < 0.3 ? BEAT_MS / 2 : BEAT_MS;
    }
    notes = notes.filter((note) => {
      if (now < note.hitAt) return true;
      if (note.isMiss) {
        if (!note.isCounted) combo = 0;
        note.isCounted = true;
        return now < note.hitAt + MISS_SHOWN_MS;
      }
      hits.push({ lane: note.lane, at: now });
      combo += 1;
      return false;
    });
    hits = hits.filter((hit) => now - hit.at < HIT_MS);
  };

  const paint = (canvas: Canvas, sheets: ArcadeSheets, now: number) => {
    fillRect(canvas, 0, 0, W, H, COLOUR.lanesScreen);
    LANE_X.forEach((x) => fillRect(canvas, x, NOTES_FROM_Y, 5, H, COLOUR.lane));
    const sinceBeat = (((now - nextBeat) % BEAT_MS) + BEAT_MS) % BEAT_MS;
    const pulse = 1 - sinceBeat / BEAT_MS;
    const bar = Math.round(6 + pulse * 10);
    fillRect(canvas, 0, H - bar, 2, bar, COLOUR.lanesBar);
    fillRect(canvas, W - 2, H - bar, 2, bar, COLOUR.lanesBar);
    LANE_X.forEach((x, lane) => drawFrame(canvas, sheets, 'lanes', hits.some((hit) => hit.lane === lane) ? 'padLit' : 'pad', x, PAD_Y));
    notes.forEach(({ lane, hitAt }) => {
      const y = PAD_Y - ((hitAt - now) / FALL_MS) * (PAD_Y - NOTES_FROM_Y);
      drawFrame(canvas, sheets, 'lanes', LANE_NOTES[lane], LANE_X[lane], y);
    });
    hits.forEach(({ lane, at }) => drawFrame(canvas, sheets, 'lanes', now - at < HIT_MS / 2 ? 'burst1' : 'burst2', LANE_X[lane], PAD_Y - 3));
    drawNumber(canvas, combo, 1, 0, COLOUR.lanesText);
  };

  return { step, paint };
};

const GRID = { columns: 12, rows: 8, cell: 3, top: 6 } as const;
const MOVE_MS = 150;
const GAME_OVER_MS = 1200;
const MAX_LENGTH = 30;
const SPARK_MS = 300;
const DIRECTIONS: readonly Cell[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const snakeTrail = (): Game => {
  let body: Cell[] = [];
  let heading: Cell = [1, 0];
  let apple: Cell = [9, 2];
  let score = 0;
  let moveAt = 0;
  let overUntil = 0;
  let spark = { at: -Infinity, cell: [0, 0] as Cell };

  const restart = () => {
    body = [[5, 4], [4, 4], [3, 4]];
    heading = [1, 0];
    apple = [9, 2];
    score = 0;
    overUntil = 0;
  };
  restart();

  const isOpen = ([x, y]: Cell) => x >= 0 && y >= 0 && x < GRID.columns && y < GRID.rows && !body.slice(0, -1).some(([bx, by]) => bx === x && by === y);

  // Shortest way to the apple; with none, any move that keeps it alive.
  const nextMove = (): Cell | undefined => {
    const [hx, hy] = body[0];
    const seen = new Set([`${hx},${hy}`]);
    const queue: { cell: Cell; first?: Cell }[] = [{ cell: [hx, hy] }];
    while (queue.length) {
      const item = queue.shift();
      if (!item) break;
      const [x, y] = item.cell;
      if (x === apple[0] && y === apple[1]) return item.first;
      DIRECTIONS.forEach((direction) => {
        const cell: Cell = [x + direction[0], y + direction[1]];
        const key = `${cell[0]},${cell[1]}`;
        if (seen.has(key) || !isOpen(cell)) return;
        seen.add(key);
        queue.push({ cell, first: item.first ?? direction });
      });
    }
    return DIRECTIONS.find(([dx, dy]) => isOpen([hx + dx, hy + dy]));
  };

  const eat = (now: number, head: Cell) => {
    score += 1;
    spark = { at: now, cell: head };
    const open: Cell[] = [];
    for (let x = 0; x < GRID.columns; x += 1) {
      for (let y = 0; y < GRID.rows; y += 1) if (!body.some(([bx, by]) => bx === x && by === y)) open.push([x, y]);
    }
    if (!open.length || body.length > MAX_LENGTH) overUntil = now + GAME_OVER_MS;
    else apple = pick(open);
  };

  const step = (now: number) => {
    if (now < moveAt) return;
    moveAt = now + MOVE_MS;
    if (overUntil) {
      if (now > overUntil) restart();
      return;
    }
    const move = nextMove();
    if (!move) {
      overUntil = now + GAME_OVER_MS;
      return;
    }
    heading = move;
    const head: Cell = [body[0][0] + move[0], body[0][1] + move[1]];
    body.unshift(head);
    if (head[0] === apple[0] && head[1] === apple[1]) eat(now, head);
    else body.pop();
  };

  const headFrame = () => {
    if (heading[0] > 0) return 'headRight';
    if (heading[0] < 0) return 'headLeft';
    return heading[1] < 0 ? 'headUp' : 'headDown';
  };

  const paint = (canvas: Canvas, sheets: ArcadeSheets, now: number) => {
    fillRect(canvas, 0, 0, W, H, COLOUR.snakeScreen);
    fillRect(canvas, 0, GRID.top - 1, W, 1, COLOUR.snakeLine);
    for (let x = 0; x < GRID.columns; x += 1) {
      for (let y = 0; y < GRID.rows; y += 1) {
        if ((x + y) % 2) fillRect(canvas, x * GRID.cell, GRID.top + y * GRID.cell, GRID.cell, GRID.cell, COLOUR.snakeTile);
      }
    }
    const at = ([x, y]: Cell) => [x * GRID.cell, GRID.top + y * GRID.cell] as const;
    drawFrame(canvas, sheets, 'snake', Math.floor(now / 250) % 2 ? 'apple2' : 'apple1', ...at(apple));
    const isBlinkedOut = overUntil > 0 && now % 200 < 100;
    if (!isBlinkedOut) body.forEach((cell, index) => drawFrame(canvas, sheets, 'snake', index ? 'body' : headFrame(), ...at(cell)));
    if (now - spark.at < SPARK_MS) {
      const [x, y] = at(spark.cell);
      drawFrame(canvas, sheets, 'snake', now - spark.at < SPARK_MS / 2 ? 'spark1' : 'spark2', x, y - 3);
    }
    drawNumber(canvas, score, 1, 0, COLOUR.snakeText);
  };

  return { step, paint };
};

export type Arcade = Record<ArcadeGameId, Game>;

export const startArcade = (): Arcade => ({ stack: stackDrop(), shooter: starSwarm(), lanes: beatLanes(), snake: snakeTrail() });

export const stepArcade = (arcade: Arcade, now: number) => ARCADE_GAMES.forEach((game) => arcade[game].step(now));

export const drawArcadeScreen = (context: CanvasRenderingContext2D, arcade: Arcade, game: ArcadeGameId, sheets: ArcadeSheets, now: number) => {
  const frame: Canvas = { pixels: new Uint8ClampedArray(W * H * 4), width: W, height: H };
  arcade[game].paint(frame, sheets, now);
  const image = context.createImageData(ARCADE_CANVAS.width, ARCADE_CANVAS.height);
  for (let col = 0; col < W; col += 1) {
    const drop = Math.floor(col / 2);
    for (let row = 0; row < H; row += 1) {
      const from = (row * W + col) * 4;
      image.data.set(frame.pixels.subarray(from, from + 4), ((row + drop) * W + col) * 4);
    }
  }
  context.putImageData(image, 0, 0);
};
