'use client';

import { Fragment, useEffect, useState } from 'react';

import {
  BOLD_SHEET,
  CLOCK_DIGIT_SHEET,
  CLOCK_FRAME,
  DAY_DIGIT_SHEET,
  WALL_CALENDAR_ART,
  WALL_CLOCK_ART,
  WALL_TIME_SPOTS,
  boldFrame,
  boldRow,
  sheetRow,
} from '../_lib/office-objects';

import CustomOfficeObject from './custom-office-object';
import CustomSpriteFrame from './custom-sprite-frame';

import type { ArtPoint, Wall } from '../_lib/office-objects';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const TICK_MS = 1000;

const sameMinute = (a: Date, b: Date) =>
  a.getMinutes() === b.getMinutes() && a.getHours() === b.getHours() && a.getDate() === b.getDate();

const spokenTime = (now: Date) => now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true });
const spokenDate = (now: Date) =>
  now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// The viewer's own local time. Unknown on the server, so every face stays dark until the page mounts.
const useNow = () => {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () =>
      setNow((previous) => {
        const current = new Date();
        return previous && sameMinute(previous, current) ? previous : current;
      });
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return now;
};

type FaceProps = { now: Date | null; wall: Wall; spot: ArtPoint; place: string };

// A 12-hour LED clock: H:MM, then AM or PM. The leading hour digit stays dark before 10.
const WallClock = ({ now, wall, spot, place }: FaceProps) => {
  const art = WALL_CLOCK_ART[wall];
  const w = art.windows;
  const hours12 = now ? now.getHours() % 12 || 12 : undefined;
  const minutes = now?.getMinutes();
  const meridiem = now ? (now.getHours() < 12 ? 'AM' : 'PM') : undefined;

  const digit = (frame: number, at: ArtPoint) => (
    <CustomSpriteFrame sheet={CLOCK_DIGIT_SHEET} frame={frame} row={sheetRow(wall)} at={at} parent={art} />
  );

  return (
    <CustomOfficeObject art={art} spot={spot} label={now ? `${place} wall clock: ${spokenTime(now)}` : `${place} wall clock`}>
      {digit(hours12 !== undefined && hours12 >= 10 ? 1 : CLOCK_FRAME.blank, w.hourTens)}
      {digit(hours12 !== undefined ? hours12 % 10 : CLOCK_FRAME.blank, w.hourOnes)}
      {now && digit(CLOCK_FRAME.colon, w.colon)}
      {digit(minutes !== undefined ? Math.floor(minutes / 10) : CLOCK_FRAME.blank, w.minuteTens)}
      {digit(minutes !== undefined ? minutes % 10 : CLOCK_FRAME.blank, w.minuteOnes)}
      {meridiem &&
        [w.meridiem0, w.meridiem1].map((at, index) => (
          <CustomSpriteFrame
            key={index}
            sheet={BOLD_SHEET}
            frame={boldFrame(meridiem[index])}
            row={boldRow(wall, 'amber')}
            at={at}
            parent={art}
          />
        ))}
    </CustomOfficeObject>
  );
};

// A tear-off calendar: the month on the red header, then the day, big, and the year.
const WallCalendar = ({ now, wall, spot, place }: FaceProps) => {
  const art = WALL_CALENDAR_ART[wall];
  const w = art.windows;

  const letters = (chars: string, windows: ArtPoint[], colour: 'white' | 'ink') =>
    windows.map((at, index) => (
      <CustomSpriteFrame
        key={`${colour}-${index}`}
        sheet={BOLD_SHEET}
        frame={boldFrame(chars[index])}
        row={boldRow(wall, colour)}
        at={at}
        parent={art}
      />
    ));
  const dayDigit = (digit: number, at: ArtPoint) => (
    <CustomSpriteFrame key={`day-${at.x}`} sheet={DAY_DIGIT_SHEET} frame={digit} row={sheetRow(wall)} at={at} parent={art} />
  );

  const day = now?.getDate();

  return (
    <CustomOfficeObject art={art} spot={spot} label={now ? `${place} wall calendar: ${spokenDate(now)}` : `${place} wall calendar`}>
      {now && (
        <>
          {letters(MONTHS[now.getMonth()], [w.month0, w.month1, w.month2], 'white')}
          {day !== undefined && day < 10 && dayDigit(day, w.daySingle)}
          {day !== undefined && day >= 10 && [dayDigit(Math.floor(day / 10), w.dayTens), dayDigit(day % 10, w.dayOnes)]}
          {letters(String(now.getFullYear()), [w.year0, w.year1, w.year2, w.year3], 'ink')}
        </>
      )}
    </CustomOfficeObject>
  );
};

// Wall clocks and calendars around the office, all on the viewer's local time.
const CustomWallTime = () => {
  const now = useNow();

  return WALL_TIME_SPOTS.map((spot) => (
    <Fragment key={spot.id}>
      <WallClock now={now} wall={spot.wall} spot={spot.clock} place={spot.name} />
      <WallCalendar now={now} wall={spot.wall} spot={spot.calendar} place={spot.name} />
    </Fragment>
  ));
};

export default CustomWallTime;
