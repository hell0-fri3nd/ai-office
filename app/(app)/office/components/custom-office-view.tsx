'use client';

import { Minus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';

import {
  FLOOR_IMAGE,
  MIN_CROP_WIDTH_PX,
  WHOLE_FLOOR_CROP,
  cropForArea,
  isWholeFloor,
  zoomCrop,
} from '../lib/floor-plan';
import { FLOOR_SETS, quadrantOf } from '../lib/floor-sets';
import { FLOOR_QUADRANTS } from '../lib/floor-zones';

import CustomAreaPicker, { WHOLE_FLOOR_VIEW_ID } from './custom-area-picker';
import CustomOfficeFloor from './custom-office-floor';

import type { ImageRect } from '../lib/floor-plan';
import type { ReactNode } from 'react';

// Areas and furniture sets share one id space. A set is small, so its frame is held to the closest zoom.
const PLACES = [...FLOOR_QUADRANTS, ...FLOOR_SETS];
const PLACE_CROPS = new Map(
  PLACES.map((place) => [place.id, zoomCrop(cropForArea(place.area), 1)]),
);

// The map after a free zoom or drag: no area button is pressed.
const FREE_VIEW_ID = 'free';

const cropFor = (viewId: string) =>
  PLACE_CROPS.get(viewId) ?? WHOLE_FLOOR_CROP;

const altFor = (viewId: string, crop: ImageRect) => {
  const place = PLACES.find((item) => item.id === viewId);
  if (place) return `Map of the ${place.name}`;
  return isWholeFloor(crop)
    ? 'Map of the whole office floor'
    : 'Zoomed-in map of the office floor';
};

// A panel floating over the map: square, with a hard pixel shadow, like the plates on the floor.
const HUD_PANEL =
  'pointer-events-auto border-2 border-border bg-card/95 shadow-[4px_4px_0_0_var(--background)]';

const BUTTON_ZOOM_STEP = 1.5;
// A 44 px square on the pixel frame. Disabled keeps the frame plain on hover.
const ZOOM_BUTTON =
  'size-11 border-2 border-border bg-background text-foreground hover:border-foreground hover:bg-background disabled:opacity-40 motion-reduce:transition-none [&_svg:not([class*=size-])]:size-5';

type CustomOfficeViewProps = {
  header: ReactNode;
};

// The whole window is the map. The floor image's dark ground matches the page, so the map reads edge
// to edge; the panels sit in the empty corners around the floor. Breaks 03 §2.5 (nothing floats over
// the content) on purpose: the user asked for a full-screen game view, and at the whole-floor zoom the
// panels only cover empty ground.
// The agent roster (custom-agent-roster) is off the page for now.
const CustomOfficeView = ({ header }: CustomOfficeViewProps) => {
  const [viewId, setViewId] = useState(WHOLE_FLOOR_VIEW_ID);
  const [view, setView] = useState({ crop: WHOLE_FLOOR_CROP, smooth: true });

  const selectArea = (id: string) => {
    setViewId(id);
    setView({ crop: cropFor(id), smooth: true });
  };

  const changeCrop = (crop: ImageRect, smooth: boolean) => {
    setViewId(isWholeFloor(crop) ? WHOLE_FLOOR_VIEW_ID : FREE_VIEW_ID);
    setView({ crop, smooth });
  };

  const zoomBy = (factor: number) => changeCrop(zoomCrop(view.crop, factor), true);

  // Escape steps back out one level: from a thing to its area, from an area (or a free view) to the
  // whole floor. Left alone while typing, so it never fights a text field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (viewId === WHOLE_FLOOR_VIEW_ID) return;
      const outTo = quadrantOf(viewId)?.id ?? WHOLE_FLOOR_VIEW_ID;
      setViewId(outTo);
      setView({ crop: cropFor(outTo), smooth: true });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewId]);

  return (
    <div className='absolute inset-0'>
      {/* The map: as large as the window allows at the floor's shape, centred. */}
      <div className='absolute inset-0 flex items-center justify-center'>
        <div
          className='w-full'
          style={{
            maxWidth: `calc(100dvh * ${FLOOR_IMAGE.width} / ${FLOOR_IMAGE.height})`,
          }}
        >
          <CustomOfficeFloor
            crop={view.crop}
            smooth={view.smooth}
            alt={altFor(viewId, view.crop)}
            viewId={viewId}
            onAreaSelect={selectArea}
            onCropChange={changeCrop}
          />
        </div>
      </div>

      {/* The panels. The layer lets clicks and drags through to the map; each panel takes its own. */}
      <div className='pointer-events-none absolute inset-0 flex flex-col justify-between gap-4 p-4 md:p-6'>
        {/* Top row: the title on the left, where to look on the right. */}
        <div className='flex items-start justify-between gap-4'>
          <div className={`${HUD_PANEL} px-4 py-3`}>{header}</div>
          <div className={`${HUD_PANEL} min-w-0 p-2`}>
            <CustomAreaPicker viewId={viewId} onViewSelect={selectArea} />
          </div>
        </div>
        {/* Bottom row: how close, on the left. */}
        <div className='flex items-end justify-start gap-4'>
          <ButtonGroup
            orientation='vertical'
            aria-label='Map zoom'
            className={`${HUD_PANEL} shrink-0 gap-2 p-2 [&>[data-slot]~[data-slot]]:border-t-2`}
          >
            <Button
              variant='outline'
              size='icon-lg'
              aria-label='Zoom in'
              disabled={view.crop.width <= MIN_CROP_WIDTH_PX + 0.5}
              onClick={() => zoomBy(1 / BUTTON_ZOOM_STEP)}
              className={ZOOM_BUTTON}
            >
              <Plus aria-hidden />
            </Button>
            <Button
              variant='outline'
              size='icon-lg'
              aria-label='Zoom out'
              disabled={isWholeFloor(view.crop)}
              onClick={() => zoomBy(BUTTON_ZOOM_STEP)}
              className={ZOOM_BUTTON}
            >
              <Minus aria-hidden />
            </Button>
          </ButtonGroup>
        </div>
      </div>
    </div>
  );
};

export default CustomOfficeView;
