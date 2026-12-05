'use client';

import { useEffect, useState } from 'react';

import { projectToImagePx } from '../_lib/floor-plan';
import { LED_FRAME, LED_SHEET, SCOREBOARD_ART, sheetRow } from '../_lib/office-objects';
import { SIDE_NAME, playRally } from '../_lib/scoreboards';

import CustomOfficeObject from './custom-office-object';
import CustomSpriteFrame from './custom-sprite-frame';

import type { CourtScoreboard } from '../_lib/scoreboards';

type CustomCourtScoreboardProps = {
  court: CourtScoreboard;
};

const RALLY_INTERVAL_MS = 2500;

const tensFrame = (score: number) => (score >= 10 ? Math.floor(score / 10) : LED_FRAME.blank);
const lampFrame = (isOn: boolean) => (isOn ? LED_FRAME.lampOn : LED_FRAME.lampOff);

const CustomCourtScoreboard = ({ court }: CustomCourtScoreboardProps) => {
  const [match, setMatch] = useState(court.start);

  // A simulated game: a rally goes to a random side every few seconds.
  useEffect(() => {
    const timer = setInterval(() => {
      setMatch((current) => playRally(current, Math.random() < 0.5 ? 'home' : 'away'));
    }, RALLY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

  const base = projectToImagePx(court.spot);
  const spot = { x: Math.round(base.x - SCOREBOARD_ART.anchor.x), y: Math.round(base.y - SCOREBOARD_ART.anchor.y) };
  const w = SCOREBOARD_ART.windows;

  // Score, then which side serves and whether it is their first or second server.
  const frames: [keyof typeof w, number][] = [
    ['homeLamp', lampFrame(match.serving === 'home')],
    ['homeTens', tensFrame(match.home)],
    ['homeOnes', match.home % 10],
    ['server1', LED_FRAME.lampOn],
    ['server2', lampFrame(match.server === 2)],
    ['awayTens', tensFrame(match.away)],
    ['awayOnes', match.away % 10],
    ['awayLamp', lampFrame(match.serving === 'away')],
  ];

  const servingName = SIDE_NAME[match.serving];
  const label = `${court.name} scoreboard: ${SIDE_NAME.home} ${match.home}, ${SIDE_NAME.away} ${match.away}. ${servingName} serving, server ${match.server}.`;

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
