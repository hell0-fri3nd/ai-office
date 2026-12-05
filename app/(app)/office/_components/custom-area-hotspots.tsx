import { FLOOR_IMAGE, projectRaisedToImagePx } from '../_lib/floor-plan';
import { FLOOR_SETS } from '../_lib/floor-sets';
import { FLOOR_QUADRANTS } from '../_lib/floor-zones';

import type { FloorRect } from '../_lib/floor-plan';

type CustomAreaHotspotsProps = {
  viewId: string;
  onAreaSelect: (areaId: string) => void;
};

const toPoints = (corners: { x: number; y: number }[]) =>
  corners.map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`).join(' ');

// An area's floor outline: a diamond on the floor image.
const floorOutline = ({ x0, y0, x1, y1 }: FloorRect) =>
  toPoints(
    [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ].map((point) => projectRaisedToImagePx(point, 0)),
  );

// A set's silhouette as a box of its height: back-top, right side, front-bottom, left side.
const boxOutline = ({ x0, y0, x1, y1 }: FloorRect, height: number) =>
  toPoints([
    projectRaisedToImagePx({ x: x0, y: y0 }, height),
    projectRaisedToImagePx({ x: x1, y: y0 }, height),
    projectRaisedToImagePx({ x: x1, y: y0 }, 0),
    projectRaisedToImagePx({ x: x1, y: y1 }, 0),
    projectRaisedToImagePx({ x: x0, y: y1 }, 0),
    projectRaisedToImagePx({ x: x0, y: y1 }, height),
  ]);

const AREAS = FLOOR_QUADRANTS.map((quadrant) => ({ id: quadrant.id, name: quadrant.name, points: floorOutline(quadrant.area) }));
const SETS = FLOOR_SETS.map((set) => ({ id: set.id, name: set.name, points: boxOutline(set.area, set.height) }));

const HOTSPOT =
  'cursor-pointer fill-white/0 stroke-transparent [stroke-width:3] transition-[fill,stroke] duration-150 hover:fill-white/10 hover:stroke-white motion-reduce:transition-none';

// Click an area, or a furniture set inside one, to zoom in on it. Sets come last so they sit on top of
// their area. Pointer only: the area buttons above the map do the same for the keyboard and screen
// readers, so these stay out of the tab order.
const CustomAreaHotspots = ({ viewId, onAreaSelect }: CustomAreaHotspotsProps) => (
  <svg
    aria-hidden="true"
    viewBox={`0 0 ${FLOOR_IMAGE.width} ${FLOOR_IMAGE.height}`}
    className="absolute inset-0 size-full"
    shapeRendering="crispEdges"
  >
    {[...AREAS, ...SETS]
      .filter((spot) => spot.id !== viewId)
      .map((spot) => (
        <polygon key={spot.id} points={spot.points} onClick={() => onAreaSelect(spot.id)} className={HOTSPOT}>
          <title>{`Zoom in on the ${spot.name}`}</title>
        </polygon>
      ))}
  </svg>
);

export default CustomAreaHotspots;
