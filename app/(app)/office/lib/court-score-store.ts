import 'client-only';

import { create } from 'zustand';

import type { CourtScore } from './office-pickleball';

// The live score of each court, written by the game on the floor and read by the wall scoreboards.
type CourtScoreState = { scores: CourtScore[] };

export const useCourtScoreStore = create<CourtScoreState>()(() => ({ scores: [undefined, undefined] }));

const sameScore = (a: CourtScore, b: CourtScore) =>
  a === b || (!!a && !!b && a.west === b.west && a.east === b.east && a.serving === b.serving && a.server === b.server);

// Called every frame; the store only changes, and the boards only re-render, when a score does.
export const publishCourtScores = (next: CourtScore[]) => {
  const { scores } = useCourtScoreStore.getState();
  if (next.every((score, i) => sameScore(score, scores[i]))) return;
  useCourtScoreStore.setState({ scores: next });
};
