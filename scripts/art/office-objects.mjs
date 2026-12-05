// Draws the office's object art (03 §10) pixel by pixel and writes it to public/assets/objects/.
// Run: node scripts/art/office-objects.mjs   (prints the geometry the components use)
//
// Objects hang or stand parallel to one of the two back walls:
// - "left"  (the long wall on the left of the floor): the face rises 1 px for every 2 px across;
// - "right" (the wall on the right, e.g. the kitchen): the face falls 1 px for every 2 px across.
// Lettering leans with the face column by column, like the floor's own COFFEE sign, so each line
// of text runs straight along the panel. Sheets hold every glyph pre-sheared for both walls; glyph
// windows sit on a fixed phase of the slope so one sheared frame fits any window.
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.join(import.meta.dirname, '../../public/assets/objects');

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const canvas = (w, h) => ({ w, h, buf: Buffer.alloc(w * h * 4) });
const put = (c, x, y, col) => {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return;
  const o = (y * c.w + x) * 4;
  const [r, g, b] = hex(col);
  c.buf[o] = r;
  c.buf[o + 1] = g;
  c.buf[o + 2] = b;
  c.buf[o + 3] = 255;
};
const save = (c, file) =>
  sharp(c.buf, { raw: { width: c.w, height: c.h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, file));

const WALLS = ['left', 'right'];

// Top row of a sloped panel W px wide at column x.
const slopeTop = (W, wall) => (wall === 'left' ? (x) => W / 2 - Math.floor(x / 2) - 1 : (x) => Math.floor(x / 2));

const C = {
  rim: '#5a6072', frame: '#2c303c', frameDark: '#1d2029', face: '#0e1016',
  post: '#9aa0ab', postDark: '#5d626e',
  home: '#63aed6', away: '#6cbf84',
  lit: '#f6c35a', lampOff: '#3a2f1d',
  paper: '#f1ece2', paperShade: '#d3cbbd', header: '#c8504a', headerDark: '#9a3a36', ring: '#3a3e4c',
  ink: '#2b2d36', white: '#ffffff',
};

// ---- Sheared sprite sheets.
// A glyph is a list of rows ('#' = on). `palettes` lists the colours to render it in.
// Rows of the sheet: for each wall (left, then right), one row per palette colour.
//
// Strokes only join cleanly when a glyph starts on the right phase of the slope. Thin (1 px) glyphs
// start on an even column on the left wall and an odd one on the right wall; bold (2 px) glyphs start
// on an even column on both, so each 2 px stroke shears as one piece. Windows are given as even x;
// `place` moves thin right-wall windows 1 px right.
const lean = (glyphW) => Math.floor((glyphW - 1) / 2);
const buildSheet = (glyphs, frameW, glyphW, glyphH, palettes, { bold = false } = {}) => {
  const pad = lean(glyphW);
  const frameH = glyphH + pad;
  const rows = WALLS.length * palettes.length;
  const sheet = canvas(glyphs.length * frameW, rows * frameH);
  WALLS.forEach((wall, wi) =>
    palettes.forEach((colourOf, pi) =>
      glyphs.forEach((glyph, f) =>
        glyph.forEach((line, gy) =>
          [...line].forEach((px, gx) => {
            const col = colourOf(px);
            if (!col) return;
            const fall = bold ? Math.floor(gx / 2) : Math.floor((gx + 1) / 2);
            const shear = wall === 'left' ? pad - Math.floor(gx / 2) : fall;
            put(sheet, f * frameW + gx, (wi * palettes.length + pi) * frameH + gy + shear, col);
          }),
        ),
      ),
    ),
  );
  return { sheet, frameH, pad, bold };
};

// Where each sheared frame's top-left goes so its glyph's first column starts `glyphY` below the face top.
const place = (top, wall, windows, glyphY, sheet) =>
  Object.fromEntries(
    Object.entries(windows).map(([k, at]) => {
      const x = wall === 'right' && !sheet.bold ? at + 1 : at;
      return [k, { x, y: top(x) + glyphY - (wall === 'left' ? sheet.pad : 0) }];
    }),
  );

// Doubles a glyph both ways, for 2 px strokes.
const double = (rows) => rows.flatMap((row) => {
  const wide = [...row].map((px) => px + px).join('');
  return [wide, wide];
});

// ---- LED glyphs: tall seven-segment digits, 5×9, with joined corners. Frames 0-9, 10 blank, 11 lamp off, 12 lamp on, 13 colon.
const LED_GLYPH_W = 5;
const LED_GLYPH_H = 9;
const LED_FRAME_W = 6;
const SEG = {
  a: [[1, 0], [2, 0], [3, 0]], f: [[0, 1], [0, 2], [0, 3]], b: [[4, 1], [4, 2], [4, 3]], g: [[1, 4], [2, 4], [3, 4]],
  e: [[0, 5], [0, 6], [0, 7]], c: [[4, 5], [4, 6], [4, 7]], d: [[1, 8], [2, 8], [3, 8]],
};
const SEVEN = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
const grid = (cells, mark = '#') => {
  const rows = Array.from({ length: LED_GLYPH_H }, () => [...'.'.repeat(LED_GLYPH_W)]);
  for (const [x, y] of cells) rows[y][x] = mark;
  return rows.map((r) => r.join(''));
};
// Corner pixels join the segments, so strokes meet whichever way the face slopes.
const CORNERS = { '0,0': 'af', '4,0': 'ab', '0,4': 'efg', '4,4': 'bcg', '0,8': 'de', '4,8': 'cd' };
const corners = (on) =>
  Object.entries(CORNERS)
    .filter(([, segs]) => [...segs].some((s) => on.includes(s)))
    .map(([xy]) => xy.split(',').map(Number));
const ledGlyphs = [
  ...SEVEN.map((on) => grid([...[...on].flatMap((s) => SEG[s]), ...corners(on)])),
  grid([]),
  grid([[1, 3], [2, 3], [1, 4], [2, 4]], 'o'),
  grid([[1, 3], [2, 3], [1, 4], [2, 4]]),
  grid([[2, 2], [2, 6]]),
];
const led = buildSheet(ledGlyphs, LED_FRAME_W, LED_GLYPH_W, LED_GLYPH_H, [(px) => ({ '#': C.lit, o: C.lampOff })[px]]);

// ---- Bold LED digits for the wall clock: 7×14 with 2 px segments. Frames 0-9, 10 blank, 11 colon.
// At the whole-floor size one art pixel is under one screen pixel, so wall lettering uses 2 px strokes.
const BIG_LED_W = 7;
const BIG_LED_H = 14;
const BIG_LED_FRAME_W = 8;
const block = (x0, x1, y0, y1) => {
  const cells = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) cells.push([x, y]);
  return cells;
};
const BIG_SEG = {
  a: block(2, 4, 0, 1), f: block(0, 1, 2, 5), b: block(5, 6, 2, 5), g: block(2, 4, 6, 7),
  e: block(0, 1, 8, 11), c: block(5, 6, 8, 11), d: block(2, 4, 12, 13),
};
const BIG_CORNERS = [
  [block(0, 1, 0, 1), 'af'], [block(5, 6, 0, 1), 'ab'], [block(0, 1, 6, 7), 'efg'],
  [block(5, 6, 6, 7), 'bcg'], [block(0, 1, 12, 13), 'de'], [block(5, 6, 12, 13), 'cd'],
];
const bigGrid = (cells) => {
  const rows = Array.from({ length: BIG_LED_H }, () => [...'.'.repeat(BIG_LED_W)]);
  for (const [x, y] of cells) rows[y][x] = '#';
  return rows.map((r) => r.join(''));
};
const bigLedGlyphs = [
  ...SEVEN.map((on) =>
    bigGrid([
      ...[...on].flatMap((seg) => BIG_SEG[seg]),
      ...BIG_CORNERS.filter(([, segs]) => [...segs].some((seg) => on.includes(seg))).flatMap(([cells]) => cells),
    ]),
  ),
  bigGrid([]),
  bigGrid([...block(0, 1, 3, 4), ...block(0, 1, 9, 10)]),
];
const bigLed = buildSheet(bigLedGlyphs, BIG_LED_FRAME_W, BIG_LED_W, BIG_LED_H, [(px) => (px === '#' ? C.lit : undefined)], { bold: true });

// ---- Bold letters: a 3×5 font doubled to 6×10. Colours: white (calendar header), ink (paper), amber (clock AM/PM).
const SMALL_FONT = {
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
  6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '##.'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'], J: ['..#', '..#', '..#', '#.#', '.#.'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'], R: ['##.', '#.#', '##.', '#.#', '#.#'], S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
};
const BOLD_CHARS = Object.keys(SMALL_FONT).join('');
const BOLD_W = 6;
const BOLD_H = 10;
const BOLD_FRAME_W = 6;
const BOLD_COLOURS = ['white', 'ink', 'lit'];
const bold = buildSheet(
  [...BOLD_CHARS].map((ch) => double(SMALL_FONT[ch])),
  BOLD_FRAME_W,
  BOLD_W,
  BOLD_H,
  BOLD_COLOURS.map((name) => (px) => (px === '#' ? C[name] : undefined)),
  { bold: true },
);

// ---- Bold day digits: a 5×7 font doubled to 10×14, in ink, for the calendar's day number.
const DAY_FONT = {
  0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
};
const DAY_W = 10;
const DAY_H = 14;
const DAY_FRAME_W = 10;
const day = buildSheet('0123456789'.split('').map((d) => double(DAY_FONT[d])), DAY_FRAME_W, DAY_W, DAY_H, [(px) => (px === '#' ? C.ink : undefined)], { bold: true });

// A dark LED housing: rim, frame, face. Returns the panel's top function.
const drawHousing = (c, W, PANEL, wall) => {
  const top = slopeTop(W, wall);
  for (let x = 0; x < W; x++) {
    const t = top(x);
    for (let d = 0; d < PANEL; d++) {
      const edge = x < 2 || x >= W - 2;
      let col = C.face;
      if (d === 0) col = C.rim;
      else if (d >= PANEL - 2) col = C.frameDark;
      else if (d < 3 || d >= PANEL - 3 || edge) col = C.frame;
      put(c, x, t + d, col);
    }
  }
  return top;
};

// ---- Scoreboard: housing on two posts (left-wall facing; it stands by the SOC fence).
const SB_W = 68;
const SB_PANEL = 20;
const SB_LEG = 14;
const SB_GLYPH_Y = 4;
const scoreboard = canvas(SB_W, SB_W / 2 + SB_PANEL + SB_LEG);
const sbTop = drawHousing(scoreboard, SB_W, SB_PANEL, 'left');
const SB_WINDOWS = { homeLamp: 6, homeTens: 12, homeOnes: 18, server1: 28, server2: 34, awayTens: 44, awayOnes: 50, awayLamp: 56 };
const stripeY = SB_GLYPH_Y + LED_GLYPH_H + 1;
for (let x = SB_WINDOWS.homeTens; x < SB_WINDOWS.homeOnes + LED_GLYPH_W; x++) put(scoreboard, x, sbTop(x) + stripeY, C.home);
for (let x = SB_WINDOWS.awayTens; x < SB_WINDOWS.awayOnes + LED_GLYPH_W; x++) put(scoreboard, x, sbTop(x) + stripeY, C.away);
for (const px of [9, SB_W - 11]) {
  for (const dx of [0, 1]) {
    const x = px + dx;
    const base = sbTop(x) + SB_PANEL;
    for (let y = base; y < base + SB_LEG; y++) put(scoreboard, x, y, dx ? C.postDark : C.post);
  }
}

// ---- Wall clock: a 12-hour LED panel, H:MM then AM/PM on the digits' baseline.
const CL_W = 66;
const CL_GLYPH_Y = 5;
const CL_PANEL = CL_GLYPH_Y + BIG_LED_H + 5;
const CL_DIGITS = { hourTens: 4, hourOnes: 14, colon: 24, minuteTens: 28, minuteOnes: 38 };
const CL_MERIDIEM = { meridiem0: 48, meridiem1: 56 };
const drawClock = (wall) => {
  const c = canvas(CL_W, CL_W / 2 + CL_PANEL);
  const top = drawHousing(c, CL_W, CL_PANEL, wall);
  const windows = {
    ...place(top, wall, CL_DIGITS, CL_GLYPH_Y, bigLed),
    ...place(top, wall, CL_MERIDIEM, CL_GLYPH_Y + BIG_LED_H - BOLD_H, bold),
  };
  return { c, windows };
};

// ---- Wall calendar: a tear-off pad. Red header with the month, then the day, big, and the year.
const CA_W = 38;
const CA_MONTH_Y = 2;
const CA_HEADER = CA_MONTH_Y + BOLD_H + 2;
const CA_DAY_Y = CA_HEADER + 3;
const CA_YEAR_Y = CA_DAY_Y + DAY_H + 3;
const CA_PAPER = CA_YEAR_Y + BOLD_H + 3 - CA_HEADER;
const drawCalendar = (wall) => {
  const c = canvas(CA_W, CA_W / 2 + CA_HEADER + CA_PAPER + 1);
  const top = slopeTop(CA_W, wall);
  const shadeX = wall === 'left' ? CA_W - 1 : 0;
  for (let x = 0; x < CA_W; x++) {
    const t = top(x);
    for (let d = 0; d < CA_HEADER; d++) put(c, x, t + d, d === CA_HEADER - 1 ? C.headerDark : C.header);
    for (let d = 0; d < CA_PAPER; d++) put(c, x, t + CA_HEADER + d, x === shadeX ? C.paperShade : C.paper);
    // Torn-off pages under the current one.
    put(c, x, t + CA_HEADER + CA_PAPER, C.paperShade);
  }
  for (const rx of [8, 29]) for (const dx of [0, 1]) put(c, rx + dx, top(rx + dx), C.ring);
  const windows = {
    ...place(top, wall, { month0: 8, month1: 16, month2: 24 }, CA_MONTH_Y, bold),
    ...place(top, wall, { dayTens: 8, dayOnes: 20, daySingle: 14 }, CA_DAY_Y, day),
    ...place(top, wall, { year0: 4, year1: 12, year2: 20, year3: 28 }, CA_YEAR_Y, bold),
  };
  return { c, windows };
};

const clocks = Object.fromEntries(WALLS.map((wall) => [wall, drawClock(wall)]));
const calendars = Object.fromEntries(WALLS.map((wall) => [wall, drawCalendar(wall)]));

Promise.all([
  save(led.sheet, 'led-digits.png'),
  save(bigLed.sheet, 'clock-digits.png'),
  save(bold.sheet, 'bold-glyphs.png'),
  save(day.sheet, 'calendar-day-digits.png'),
  save(scoreboard, 'scoreboard.png'),
  ...WALLS.map((wall) => save(clocks[wall].c, `wall-clock-${wall}.png`)),
  ...WALLS.map((wall) => save(calendars[wall].c, `wall-calendar-${wall}.png`)),
]).then(() => {
  const sheetInfo = (s, frameW, frames, palettes) => ({ frameWidth: frameW, frameHeight: s.frameH, frames, rows: WALLS.length * palettes });
  const info = {
    sheets: {
      led: sheetInfo(led, LED_FRAME_W, ledGlyphs.length, 1),
      clockDigits: sheetInfo(bigLed, BIG_LED_FRAME_W, bigLedGlyphs.length, 1),
      bold: { ...sheetInfo(bold, BOLD_FRAME_W, BOLD_CHARS.length, BOLD_COLOURS.length), chars: BOLD_CHARS, colours: BOLD_COLOURS },
      day: sheetInfo(day, DAY_FRAME_W, 10, 1),
    },
    scoreboard: {
      width: SB_W, height: scoreboard.h, anchor: { x: SB_W / 2, y: sbTop(SB_W / 2) + SB_PANEL + SB_LEG },
      windows: place(sbTop, 'left', SB_WINDOWS, SB_GLYPH_Y, led),
    },
    clock: { width: CL_W, height: clocks.left.c.h, left: clocks.left.windows, right: clocks.right.windows },
    calendar: { width: CA_W, height: calendars.left.c.h, left: calendars.left.windows, right: calendars.right.windows },
  };
  console.log(JSON.stringify(info));
});
