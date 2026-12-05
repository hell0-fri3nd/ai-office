import Image from 'next/image';

import { FLOOR_IMAGE, cropLayout } from '../_lib/floor-plan';
import { COURT_SCOREBOARDS } from '../_lib/scoreboards';

import CustomAreaHotspots from './custom-area-hotspots';
import CustomCourtScoreboard from './custom-court-scoreboard';
import CustomWallTime from './custom-wall-time';

import type { ImageRect } from '../_lib/floor-plan';

type CustomOfficeFloorProps = {
  crop: ImageRect;
  alt: string;
  viewId: string;
  onAreaSelect: (areaId: string) => void;
};

// The map always fills the full content width, so the office reads as large as the screen allows.
const CustomOfficeFloor = ({ crop, alt, viewId, onAreaSelect }: CustomOfficeFloorProps) => {
  const layout = cropLayout(crop);

  return (
    <div className="relative aspect-[1913/1064] w-full overflow-hidden">
      <div
        className="@container absolute aspect-[1913/1064] transition-[width,left,top] duration-300 ease-out motion-reduce:transition-none"
        style={{
          width: `${layout.widthPercent}%`,
          left: `${layout.leftPercent}%`,
          top: `${layout.topPercent}%`,
        }}
      >
        <Image
          src={FLOOR_IMAGE.src}
          alt={alt}
          fill
          unoptimized
          priority
          sizes="100vw"
          className="[image-rendering:pixelated]"
        />
        <CustomAreaHotspots viewId={viewId} onAreaSelect={onAreaSelect} />
        <CustomWallTime />
        {COURT_SCOREBOARDS.map((court) => (
          <CustomCourtScoreboard key={court.id} court={court} />
        ))}
      </div>
    </div>
  );
};

export default CustomOfficeFloor;
