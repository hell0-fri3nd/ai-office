import { FLOOR_QUADRANTS } from './floor-zones';

import type { FloorRect } from './floor-plan';

export type FloorSet = {
  id: string;
  name: string;
  area: FloorRect;
  // Height of its tallest part, in metres: the click target covers the whole piece, not just its footprint.
  height: number;
};

// The furniture and objects on the floor you can click to zoom in on, in floor metres. Footprints
// were read off the floor image with a 1 m grid laid over it.
export const FLOOR_SETS: FloorSet[] = [
  // Cafeteria
  { id: 'cafeteria-coffee', name: 'Coffee counter', area: { x0: 1.2, y0: 0, x1: 5.6, y1: 1.0 }, height: 1.3 },
  { id: 'cafeteria-machines', name: 'Coffee machines', area: { x0: 6.3, y0: 0, x1: 8.7, y1: 0.9 }, height: 1.9 },
  { id: 'cafeteria-kitchenette', name: 'Kitchenette', area: { x0: 9.2, y0: 0, x1: 15.0, y1: 1.0 }, height: 1.9 },
  { id: 'cafeteria-bar', name: 'Bar and video wall', area: { x0: 0.9, y0: 3.3, x1: 2.6, y1: 11.7 }, height: 1.1 },
  { id: 'cafeteria-lounge', name: 'Lounge sofas', area: { x0: 3.1, y0: 8.5, x1: 6.8, y1: 12.0 }, height: 0.8 },
  { id: 'cafeteria-table-1', name: 'Table 1', area: { x0: 5.5, y0: 2.5, x1: 7.3, y1: 4.0 }, height: 0.85 },
  { id: 'cafeteria-table-2', name: 'Table 2', area: { x0: 8.7, y0: 2.5, x1: 10.5, y1: 4.3 }, height: 0.85 },
  { id: 'cafeteria-table-3', name: 'Table 3', area: { x0: 7.1, y0: 5.3, x1: 8.9, y1: 7.1 }, height: 0.85 },
  { id: 'cafeteria-table-4', name: 'Table 4', area: { x0: 10.5, y0: 4.9, x1: 12.3, y1: 6.7 }, height: 0.85 },
  { id: 'cafeteria-table-5', name: 'Table 5', area: { x0: 4.1, y0: 5.5, x1: 5.9, y1: 7.0 }, height: 0.85 },
  { id: 'cafeteria-booth', name: 'Booth', area: { x0: 10.5, y0: 8.5, x1: 13.3, y1: 11.1 }, height: 1.2 },
  // Rest & arcade
  { id: 'rest-ps5', name: 'PS5 corner', area: { x0: 24.6, y0: 0, x1: 28.6, y1: 5.2 }, height: 1.8 },
  { id: 'rest-arcade', name: 'Arcade machines', area: { x0: 28.6, y0: 0, x1: 32, y1: 2.2 }, height: 1.9 },
  { id: 'rest-pool-1', name: 'Pool table 1', area: { x0: 16.2, y0: 0.4, x1: 19.3, y1: 2.8 }, height: 0.9 },
  { id: 'rest-table-tennis', name: 'Table tennis', area: { x0: 25.6, y0: 5.4, x1: 27.8, y1: 8.2 }, height: 0.9 },
  { id: 'rest-lounge', name: 'Lounge', area: { x0: 16.4, y0: 3.8, x1: 23.2, y1: 9.4 }, height: 0.8 },
  { id: 'rest-bar', name: 'Bar counter', area: { x0: 29.2, y0: 2.6, x1: 31.0, y1: 12.6 }, height: 1.1 },
  { id: 'rest-darts', name: 'Dart board', area: { x0: 22.6, y0: 0, x1: 24.2, y1: 2.9 }, height: 2.2 },
  { id: 'rest-smoking', name: 'Smoking room', area: { x0: 19.95, y0: 10.15, x1: 24.45, y1: 14.4 }, height: 2.9 },
  // Pickleball courts
  { id: 'court-a', name: 'Court 2', area: { x0: 17.07, y0: 17.25, x1: 30.4, y1: 23.2 }, height: 1.7 },
  { id: 'court-b', name: 'Court 1', area: { x0: 17.07, y0: 24.35, x1: 30.4, y1: 30.3 }, height: 1.7 },
];

// The area a set belongs to: the quadrant its middle stands in.
export const quadrantOf = (setId: string) => {
  const set = FLOOR_SETS.find(({ id }) => id === setId);
  if (!set) return undefined;
  const x = (set.area.x0 + set.area.x1) / 2;
  const y = (set.area.y0 + set.area.y1) / 2;
  return FLOOR_QUADRANTS.find(({ area }) => x >= area.x0 && x <= area.x1 && y >= area.y0 && y <= area.y1);
};

export const setsIn = (quadrantId: string) => FLOOR_SETS.filter(({ id }) => quadrantOf(id)?.id === quadrantId);
