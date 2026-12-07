'use client';

import { useCourtScoreStore } from '../_lib/court-score-store';
import { projectToImagePx } from '../_lib/floor-plan';
import { LED_FRAME, LED_SHEET, SCOREBOARD_ART, sheetRow } from '../_lib/office-objects';
import { SIDE_NAME } from '../_lib/scoreboards';

import CustomOfficeObject from './custom-office-object';
import CustomSpriteFrame from './custom-sprite-frame';

import type { CourtScoreboard } from '../_lib/scoreboards';

type CustomCourtScoreboardProps = {
  court: CourtScoreboard;
};

const tensFrame = (score: number) => (score >= 10 ? Math.floor(score / 10) : LED_FRAME.blank);
const lampFrame = (isOn: boolean) => (isOn ? LED_FRAME.lampOn : LED_FRAME.lampOff);

const CustomCourtScoreboard = ({ court }: CustomCourtScoreboardProps) => {
  // The game being played on this court right now; the board goes dark between games.
  const live = useCourtScoreStore((state) => state.scores[court.court]);
  const match = live && { home: live.east, away: live.west, serving: live.serving === 'east' ? 'home' : 'away', server: live.server } as const;

  const base = projectToImagePx(court.spot);
  const spot = { x: Math.round(base.x - SCOREBOARD_ART.anchor.x), y: Math.round(base.y - SCOREBOARD_ART.anchor.y) };
  const w = SCOREBOARD_ART.windows;

  // Score, then which side serves and whether it is their first or second server.
  const frames: [keyof typeof w, number][] = match
    ? [
        ['homeLamp', lampFrame(match.serving === 'home')],
        ['homeTens', tensFrame(match.home)],
        ['homeOnes', match.home % 10],
        ['server1', LED_FRAME.lampOn],
        ['server2', lampFrame(match.server === 2)],
        ['awayTens', tensFrame(match.away)],
        ['awayOnes', match.away % 10],
        ['awayLamp', lampFrame(match.serving === 'away')],
      ]
    : [
        ['homeLamp', LED_FRAME.lampOff],
        ['homeTens', LED_FRAME.blank],
        ['homeOnes', LED_FRAME.blank],
        ['server1', LED_FRAME.lampOff],
        ['server2', LED_FRAME.lampOff],
        ['awayTens', LED_FRAME.blank],
        ['awayOnes', LED_FRAME.blank],
        ['awayLamp', LED_FRAME.lampOff],
      ];

  const label = match
    ? `${court.name} scoreboard: ${SIDE_NAME.home} ${match.home}, ${SIDE_NAME.away} ${match.away}. ${SIDE_NAME[match.serving]} serving, server ${match.server}.`
    : `${court.name} scoreboard: no game in play.`;

  return (
    <CustomOfficeObject art={SCOREBOARD_ART} spot={spot} label={label}>
      {frames.map(([window, frame]) => (
        <CustomSpriteFrame
          key={window}
          sheet={LED_SHEET}
          frame={frame}
          row={sheetRow(SCOREBOARD_ART.wall)}
          at={w[window]}
          parent={SCOREBOARD_ART}
        />
      ))}
    </CustomOfficeObject>
  );
};

export default CustomCourtScoreboard;
