'use client';

import { useState } from 'react';

import { WHOLE_FLOOR_CROP, cropForArea } from '../_lib/floor-plan';
import { FLOOR_QUADRANTS } from '../_lib/floor-zones';

import CustomAreaPicker, { WHOLE_FLOOR_VIEW_ID } from './custom-area-picker';
import CustomOfficeFloor from './custom-office-floor';

const QUADRANT_CROPS = new Map(FLOOR_QUADRANTS.map((quadrant) => [quadrant.id, cropForArea(quadrant.area)]));

const WHOLE_FLOOR_VIEW = { crop: WHOLE_FLOOR_CROP, alt: 'Map of the whole office floor' };

// The whole floor in one box, or zoomed in on one area.
const viewFor = (viewId: string) => {
  const quadrant = FLOOR_QUADRANTS.find((item) => item.id === viewId);
  const crop = quadrant ? QUADRANT_CROPS.get(quadrant.id) : undefined;
  return quadrant && crop ? { crop, alt: `Map of the ${quadrant.name}` } : WHOLE_FLOOR_VIEW;
};

// The agent roster (custom-agent-roster) is off the page for now; it comes back beside the floor.
const CustomOfficeView = () => {
  const [viewId, setViewId] = useState(WHOLE_FLOOR_VIEW_ID);

  const view = viewFor(viewId);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <CustomAreaPicker viewId={viewId} onViewSelect={setViewId} />
      <CustomOfficeFloor crop={view.crop} alt={view.alt} viewId={viewId} onAreaSelect={setViewId} />
    </div>
  );
};

export default CustomOfficeView;
