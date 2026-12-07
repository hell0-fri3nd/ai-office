import type { FloorRect } from './floor-plan';

export type FloorQuadrant = {
  id: string;
  name: string;
  area: FloorRect;
};

// The floor (32 × 31.3 m) splits into four near-equal quadrants around the main corridor (y 14.4–16.2 m).
// The SOC office comes first: it is where the agents work.
export const FLOOR_QUADRANTS: FloorQuadrant[] = [
  { id: 'soc', name: 'SOC office', area: { x0: 0, y0: 16.2, x1: 15.4, y1: 31.3 } },
  { id: 'cafeteria', name: 'Cafeteria', area: { x0: 0, y0: 0, x1: 15.4, y1: 14.4 } },
  { id: 'resting-arcade', name: 'Rest & arcade', area: { x0: 15.4, y0: 0, x1: 32, y1: 14.4 } },
  { id: 'pickleball', name: 'Pickleball courts', area: { x0: 15.4, y0: 16.2, x1: 32, y1: 31.3 } },
];
