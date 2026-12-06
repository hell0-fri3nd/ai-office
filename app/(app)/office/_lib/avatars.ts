import type { SpriteSheet } from './office-objects';

// The team avatars in public/assets/avatars/team/, in the art's own pixels.
// Each member has a sheet: rows 0–3 walk (4 frames, one row per direction); rows 4–5 sit (one column per
// direction, row 5 is the upper body 1 px lower for a seated bob). And a portrait of the face.

export const AVATAR_IDS = [
  't01', 't02', 't03', 't04', 't05', 't06', 't07', 't08', 't09',
  't10', 't11', 't12', 't13', 't14', 't15', 't16', 't17',
] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

export type Facing = 'down' | 'left' | 'right' | 'up';

// Sheet row for each direction the avatar faces.
export const FACING_ROW = { down: 0, left: 1, right: 2, up: 3 } as const satisfies Record<Facing, number>;

export const SEATED_ROWS = [4, 5] as const;

// Floor-image pixels per sprite pixel: a 32 px frame stands about 1.6 m tall on the floor.
export const SPRITE_SCALE = 1.5;

// Bump when the sheets' layout changes: an open page keeps the old image in memory, and cutting the new
// layout's frames out of it shows broken, half-drawn people.
const SHEET_VERSION = 3;

export const avatarSheet = (id: AvatarId): SpriteSheet => ({
  src: `/assets/avatars/team/sheets/${id}.png?v=${SHEET_VERSION}`,
  frameWidth: 32,
  frameHeight: 32,
  frames: 4,
  rows: 6,
});

export const AVATAR_PORTRAIT_SIZE_PX = 32;

export const avatarPortrait = (id: AvatarId) => `/assets/avatars/team/portraits/${id}.png`;
