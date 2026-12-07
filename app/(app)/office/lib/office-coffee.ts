import { SEATED_ROWS, type Facing } from './avatars';
import { isSeated, spriteCell, type Walker } from './office-life';

import type { FloorPoint } from './floor-plan';

// Someone who gets a coffee carries a takeaway cup (public/assets/objects/coffee-cup.png, 6×8) to
// wherever they drink it. Seated at a desk or table they put it down, pick it up every so often for a sip
// and put it back; anywhere else they hold it and lift it to sip. Thin steam rises from the lid while it
// is hot. Positions in the hand are in the sprite's own 32 px frame (the cup's top-left corner).

export const CUP_SRC = '/assets/objects/coffee-cup.png';
export const CUP_SIZE = { width: 6, height: 8 } as const;

// The cup in the hand, held a little out in front. Facing left, the art is mirrored.
const HOLD: Record<Facing, { x: number; y: number }> = {
  down: { x: 21, y: 15 },
  left: { x: 9, y: 16 },
  right: { x: 18, y: 16 },
  up: { x: 22, y: 16 },
};
// Seated people hold it closer, resting near the lap.
const SEATED_HOLD: Record<Facing, { x: number; y: number }> = {
  down: { x: 19, y: 16 },
  left: { x: 9, y: 17 },
  right: { x: 18, y: 17 },
  up: { x: 22, y: 17 },
};
// Up at the mouth. From behind the cup is hidden by the head, so they just hold it.
const SIP: Partial<Record<Facing, { x: number; y: number }>> = {
  down: { x: 13, y: 9 },
  left: { x: 6, y: 9 },
  right: { x: 20, y: 9 },
};

// Holding it: a sip every few seconds. At a table: down most of the time, then up, sip, and down again.
const HELD_SIP_EVERY_MS = 6500;
const HELD_SIP_MS = 1300;
const TABLE_CYCLE_MS = 9000;
const TABLE_DOWN_MS = 5200;
const LIFT_MS = 600;

// Steam: thin wisps leave the middle of the lid, sway, rise and fade. In cup pixels from its top-left.
export const WISP_COUNT = 3;
export const WISP_SIZE = { width: 1, height: 2 } as const;
const WISP_RISE_MS = 1600;
const WISP_RISE_PX = 9;

export type Wisp = { x: number; y: number; opacity: number };

export type CupPose =
  | { place: 'hand'; x: number; y: number; isMirrored: boolean; steam: Wisp[] }
  | { place: 'table'; px: { x: number; y: number }; under: FloorPoint; steam: Wisp[] }
  | undefined;

// Each person drinks on their own beat, so a table doesn't sip in step.
const beat = (walker: Walker) => walker.id.charCodeAt(2) * 977;

const steamAt = (walker: Walker, now: number, isReducedMotion: boolean): Wisp[] => {
  if (isReducedMotion) return [];
  return Array.from({ length: WISP_COUNT }, (_, i) => {
    const rise = ((now + beat(walker)) / WISP_RISE_MS + i / WISP_COUNT) % 1;
    return {
      x: 3 + Math.round(Math.sin(rise * 6 + i * 2.1) * 1.5),
      y: -2 - Math.round(rise * WISP_RISE_PX),
      opacity: 0.95 * (1 - rise * 0.85) * Math.min(1, rise * 5),
    };
  });
};

export const cupPose = (walker: Walker, now: number, isReducedMotion: boolean): CupPose => {
  if (!walker.hasCoffee) return undefined;
  const seated = isSeated(walker);
  const table = seated ? walker.spot.tableTop : undefined;
  const steam = steamAt(walker, now, isReducedMotion);

  if (table) {
    const t = isReducedMotion ? 0 : (now + beat(walker)) % TABLE_CYCLE_MS;
    if (t < TABLE_DOWN_MS) return { place: 'table', px: table.px, under: table.under, steam };
  }
  const isSipping = (() => {
    if (walker.isWalking || isReducedMotion) return false;
    if (table) {
      const t = (now + beat(walker)) % TABLE_CYCLE_MS;
      return t >= TABLE_DOWN_MS + LIFT_MS && t < TABLE_CYCLE_MS - LIFT_MS;
    }
    return (now + beat(walker)) % HELD_SIP_EVERY_MS < HELD_SIP_MS;
  })();
  const sip = isSipping ? SIP[walker.facing] : undefined;
  const at = sip ?? (seated ? SEATED_HOLD : HOLD)[walker.facing];
  // The second seated row has the upper body 1 px lower, so the cup bobs with it.
  const bob = seated && spriteCell(walker, now, isReducedMotion).row === SEATED_ROWS[1] ? 1 : 0;
  // No steam over the face while drinking.
  return { place: 'hand', x: at.x, y: at.y + bob, isMirrored: walker.facing === 'left', steam: sip ? [] : steam };
};
