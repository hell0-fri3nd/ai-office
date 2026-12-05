import type { FloorRect } from './floor-plan';

export type FloorSet = {
  id: string;
  name: string;
  area: FloorRect;
  // Height of its tallest part, in metres: the click target covers the whole piece, not just its footprint.
  height: number;
};

// The furniture sets drawn into the cafeteria (scripts/art cafeteria redraw), in floor metres.
export const FLOOR_SETS: FloorSet[] = [
  { id: 'cafeteria-bar', name: 'Bar and video wall', area: { x0: 0.9, y0: 3.3, x1: 2.6, y1: 11.7 }, height: 1.1 },
  { id: 'cafeteria-lounge', name: 'Lounge sofas', area: { x0: 3.1, y0: 8.5, x1: 6.8, y1: 12.0 }, height: 0.8 },
  { id: 'cafeteria-table-1', name: 'Table 1', area: { x0: 5.5, y0: 2.5, x1: 7.3, y1: 4.0 }, height: 0.85 },
  { id: 'cafeteria-table-2', name: 'Table 2', area: { x0: 8.7, y0: 2.5, x1: 10.5, y1: 4.3 }, height: 0.85 },
  { id: 'cafeteria-table-3', name: 'Table 3', area: { x0: 7.1, y0: 5.3, x1: 8.9, y1: 7.1 }, height: 0.85 },
  { id: 'cafeteria-table-4', name: 'Table 4', area: { x0: 10.5, y0: 4.9, x1: 12.3, y1: 6.7 }, height: 0.85 },
  { id: 'cafeteria-table-5', name: 'Table 5', area: { x0: 4.1, y0: 5.5, x1: 5.9, y1: 7.0 }, height: 0.85 },
  { id: 'cafeteria-booth', name: 'Booth', area: { x0: 10.5, y0: 8.5, x1: 13.3, y1: 11.1 }, height: 1.2 },
];
