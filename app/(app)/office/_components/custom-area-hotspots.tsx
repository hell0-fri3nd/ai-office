import { FLOOR_IMAGE, projectToImagePx } from '../_lib/floor-plan';
import { FLOOR_QUADRANTS } from '../_lib/floor-zones';

import type { FloorRect } from '../_lib/floor-plan';

type CustomAreaHotspotsProps = {
  viewId: string;
  onAreaSelect: (areaId: string) => void;
};

// The area's floor outline as a diamond on the floor image.
const outline = ({ x0, y0, x1, y1 }: FloorRect) =>
  [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
    .map(projectToImagePx)
    .map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`)
    .join(' ');

const AREAS = FLOOR_QUADRANTS.map((quadrant) => ({ ...quadrant, points: outline(quadrant.area) }));

// Click an area on the map to zoom in on it. Pointer only: the area buttons above the map
// do the same for the keyboard and screen readers, so these stay out of the tab order.
const CustomAreaHotspots = ({ viewId, onAreaSelect }: CustomAreaHotspotsProps) => (
  <svg
    aria-hidden="true"
    viewBox={`0 0 ${FLOOR_IMAGE.width} ${FLOOR_IMAGE.height}`}
    className="absolute inset-0 size-full"
    shapeRendering="crispEdges"
  >
    {AREAS.filter((area) => area.id !== viewId).map((area) => (
      <polygon
        key={area.id}
        points={area.points}
        onClick={() => onAreaSelect(area.id)}
        className="cursor-pointer fill-white/0 stroke-transparent [stroke-width:3] transition-[fill,stroke] duration-150 hover:fill-white/10 hover:stroke-white motion-reduce:transition-none"
      >
        <title>{`Zoom in on the ${area.name}`}</title>
      </polygon>
    ))}
  </svg>
);

export default CustomAreaHotspots;
