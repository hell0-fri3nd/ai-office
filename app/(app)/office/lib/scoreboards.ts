import type { FloorPoint } from './floor-plan';

export type Side = 'home' | 'away';

export type CourtScoreboard = {
  id: string;
  name: string;
  // Which court's game it shows: 0 is the court nearer the corridor.
  court: 0 | 1;
  // Where the middle of the board's base meets the floor.
  spot: FloorPoint;
};

// Home is the east team (blue paddles), away the west team (mint paddles).
export const SIDE_NAME = { home: 'Blue', away: 'Green' } as const satisfies Record<Side, string>;

// Each board stands behind its court's far baseline, against the fence, facing the court.
export const COURT_SCOREBOARDS: CourtScoreboard[] = [
  { id: 'court-1', name: 'Court 1', court: 1, spot: { x: 15.85, y: 26.45 } },
  { id: 'court-2', name: 'Court 2', court: 0, spot: { x: 15.85, y: 19.3 } },
];
