import type { Walker } from './office-life';

// Someone on a smoke break holds a lit cigarette at their side, lifts it for a drag every few seconds,
// and a thin line of smoke rises from the tip. Everything here is in the sprite's own 32 px frame.

export const PUFF_COUNT = 3;

// Frame positions for someone facing the viewer: the right hand hangs at the side, the mouth is just
// right of the face's middle.
const HAND = { x: 24, y: 20 };
const MOUTH = { x: 18, y: 12 };

const DRAG_EVERY_MS = 5200;
const DRAG_MS = 1100;
const PUFF_RISE_MS = 1800;
const PUFF_RISE_PX = 11;

export type Puff = { x: number; y: number; size: number; opacity: number };

export type SmokingPose = { cigarette: { x: number; y: number }; puffs: Puff[] } | undefined;

// Each person drags on their own beat, so a group doesn't move in step.
const beat = (walker: Walker) => walker.id.charCodeAt(2) * 731;

export const smokingPose = (walker: Walker, now: number, isReducedMotion: boolean): SmokingPose => {
  if (walker.isWalking || walker.spot.activity !== 'smoking') return undefined;
  if (isReducedMotion) return { cigarette: HAND, puffs: [] };

  const isDragging = (now + beat(walker)) % DRAG_EVERY_MS < DRAG_MS;
  const cigarette = isDragging ? MOUTH : HAND;
  const tip = { x: cigarette.x + 3, y: cigarette.y };
  const puffs = Array.from({ length: PUFF_COUNT }, (_, i) => {
    const rise = ((now + beat(walker)) / PUFF_RISE_MS + i / PUFF_COUNT) % 1;
    return {
      x: tip.x + Math.round(Math.sin(rise * 5 + i) * 1.5),
      y: tip.y - 1 - Math.round(rise * PUFF_RISE_PX),
      size: 2 + Math.round(rise * 2),
      opacity: 0.95 * (1 - rise * 0.8),
    };
  });
  return { cigarette, puffs };
};
