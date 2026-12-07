// Geometry of the object art in public/assets/objects/, in the art's own pixels.
// It comes from scripts/art/office-objects.mjs: re-run that script and copy its output here
// whenever the art changes.

export type ArtPoint = { x: number; y: number };

export type ObjectArt = { src: string; width: number; height: number };

export type SpriteSheet = { src: string; frameWidth: number; frameHeight: number; frames: number; rows: number };

// Which back wall an object hangs on. Left-wall art rises 1 px for every 2 px across; right-wall art falls.
// Lettering leans with the wall, so every glyph sheet holds one set of rows per wall.
export type Wall = 'left' | 'right';

const WALL_INDEX = { left: 0, right: 1 } as const satisfies Record<Wall, number>;

// The sheet row for a wall and, on multi-colour sheets, a colour.
export const sheetRow = (wall: Wall, colour = 0, colours = 1) => WALL_INDEX[wall] * colours + colour;

// Amber seven-segment LEDs (5×9), shared by the scoreboard and the wall clocks.
export const LED_SHEET: SpriteSheet = {
  src: '/assets/objects/led-digits.png',
  frameWidth: 6,
  frameHeight: 11,
  frames: 14,
  rows: 2,
};

export const LED_FRAME = { blank: 10, lampOff: 11, lampOn: 12, colon: 13 } as const;

// Bold LED digits (7×14, 2 px segments) for the wall clocks. Frames 0-9, then blank and colon.
export const CLOCK_DIGIT_SHEET: SpriteSheet = {
  src: '/assets/objects/clock-digits.png',
  frameWidth: 8,
  frameHeight: 17,
  frames: 12,
  rows: 2,
};

export const CLOCK_FRAME = { blank: 10, colon: 11 } as const;

// Bold letters and digits (6×10, 2 px strokes) in three colours: white (calendar header),
// ink (calendar paper), amber (clock AM/PM).
export const BOLD_GLYPHS = '0123456789ABCDEFGJLMNOPRSTUVY';

export const BOLD_COLOUR = { white: 0, ink: 1, amber: 2 } as const;

export const BOLD_SHEET: SpriteSheet = {
  src: '/assets/objects/bold-glyphs.png',
  frameWidth: 6,
  frameHeight: 12,
  frames: BOLD_GLYPHS.length,
  rows: 6,
};

export const boldFrame = (char: string) => BOLD_GLYPHS.indexOf(char);

export const boldRow = (wall: Wall, colour: keyof typeof BOLD_COLOUR) =>
  sheetRow(wall, BOLD_COLOUR[colour], Object.keys(BOLD_COLOUR).length);

// The calendar's day number: bold 10×14 digits in ink. Frame n is digit n.
export const DAY_DIGIT_SHEET: SpriteSheet = {
  src: '/assets/objects/calendar-day-digits.png',
  frameWidth: 10,
  frameHeight: 18,
  frames: 10,
  rows: 2,
};

export const SCOREBOARD_ART = {
  src: '/assets/objects/scoreboard.png',
  width: 68,
  height: 68,
  wall: 'left',
  // Where the middle of the board's base meets the floor.
  anchor: { x: 34, y: 50 },
  windows: {
    homeLamp: { x: 6, y: 32 },
    homeTens: { x: 12, y: 29 },
    homeOnes: { x: 18, y: 26 },
    server1: { x: 28, y: 21 },
    server2: { x: 34, y: 18 },
    awayTens: { x: 44, y: 13 },
    awayOnes: { x: 50, y: 10 },
    awayLamp: { x: 56, y: 7 },
  },
} as const;

export const WALL_CLOCK_ART = {
  left: {
    src: '/assets/objects/wall-clock-left.png',
    width: 66,
    height: 57,
    windows: {
      hourTens: { x: 4, y: 32 },
      hourOnes: { x: 14, y: 27 },
      colon: { x: 24, y: 22 },
      minuteTens: { x: 28, y: 20 },
      minuteOnes: { x: 38, y: 15 },
      meridiem0: { x: 48, y: 15 },
      meridiem1: { x: 56, y: 11 },
    },
  },
  right: {
    src: '/assets/objects/wall-clock-right.png',
    width: 66,
    height: 57,
    windows: {
      hourTens: { x: 4, y: 7 },
      hourOnes: { x: 14, y: 12 },
      colon: { x: 24, y: 17 },
      minuteTens: { x: 28, y: 19 },
      minuteOnes: { x: 38, y: 24 },
      meridiem0: { x: 48, y: 33 },
      meridiem1: { x: 56, y: 37 },
    },
  },
} as const;

export const WALL_CALENDAR_ART = {
  left: {
    src: '/assets/objects/wall-calendar-left.png',
    width: 38,
    height: 67,
    windows: {
      month0: { x: 8, y: 14 },
      month1: { x: 16, y: 10 },
      month2: { x: 24, y: 6 },
      dayTens: { x: 8, y: 27 },
      dayOnes: { x: 20, y: 21 },
      daySingle: { x: 14, y: 24 },
      year0: { x: 4, y: 48 },
      year1: { x: 12, y: 44 },
      year2: { x: 20, y: 40 },
      year3: { x: 28, y: 36 },
    },
  },
  right: {
    src: '/assets/objects/wall-calendar-right.png',
    width: 38,
    height: 67,
    windows: {
      month0: { x: 8, y: 6 },
      month1: { x: 16, y: 10 },
      month2: { x: 24, y: 14 },
      dayTens: { x: 8, y: 21 },
      dayOnes: { x: 20, y: 27 },
      daySingle: { x: 14, y: 24 },
      year0: { x: 4, y: 36 },
      year1: { x: 12, y: 40 },
      year2: { x: 20, y: 44 },
      year3: { x: 28, y: 48 },
    },
  },
} as const;

export type WallTimeSpot = {
  id: string;
  name: string;
  wall: Wall;
  // Top-left of each object's art on the floor image.
  clock: ArtPoint;
  calendar: ArtPoint;
};

export const WALL_TIME_SPOTS: WallTimeSpot[] = [
  // The kitchen wall above the sink: calendar first, then the clock, both clear of the microwave.
  { id: 'kitchen', name: 'Kitchen', wall: 'right', clock: { x: 1240, y: 166 }, calendar: { x: 1192, y: 134 } },
];
