import type { FloorPoint } from './floor-plan';

export type Side = 'home' | 'away';

// Doubles pickleball: only the serving team scores. Each team gets two servers (1, then 2)
// before the serve passes to the other side.
export type MatchState = { home: number; away: number; serving: Side; server: 1 | 2 };

export type CourtScoreboard = {
  id: string;
  name: string;
  // Where the middle of the board's base meets the floor.
  spot: FloorPoint;
  start: MatchState;
};

export const SIDE_NAME = { home: 'Blue', away: 'Green' } as const satisfies Record<Side, string>;

// Each board stands behind its court's far baseline, against the fence, facing the court.
export const COURT_SCOREBOARDS: CourtScoreboard[] = [
  { id: 'court-1', name: 'Court 1', spot: { x: 15.85, y: 26.45 }, start: { home: 4, away: 2, serving: 'home', server: 1 } },
  { id: 'court-2', name: 'Court 2', spot: { x: 15.85, y: 19.3 }, start: { home: 7, away: 9, serving: 'away', server: 2 } },
];

const WINNING_POINTS = 11;
const WINNING_LEAD = 2;

const otherSide = (side: Side): Side => (side === 'home' ? 'away' : 'home');

// Games go to 11, won by 2.
export const isGameOver = ({ home, away }: MatchState) =>
  Math.max(home, away) >= WINNING_POINTS && Math.abs(home - away) >= WINNING_LEAD;

// A new game opens on server 2, so the first serving team gets only one server.
const newGame = (lastServing: Side): MatchState => ({ home: 0, away: 0, serving: otherSide(lastServing), server: 2 });

export const playRally = (state: MatchState, rallyWinner: Side): MatchState => {
  if (isGameOver(state)) return newGame(state.serving);
  if (rallyWinner === state.serving) return { ...state, [state.serving]: state[state.serving] + 1 };
  if (state.server === 1) return { ...state, server: 2 };
  return { ...state, serving: otherSide(state.serving), server: 1 };
};
