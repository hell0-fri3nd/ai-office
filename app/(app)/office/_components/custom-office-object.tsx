import Image from 'next/image';

import { FLOOR_IMAGE } from '../_lib/floor-plan';

import type { ArtPoint, ObjectArt } from '../_lib/office-objects';
import type { ReactNode } from 'react';

type CustomOfficeObjectProps = {
  art: ObjectArt;
  // The art's top-left corner, in floor-image pixels.
  spot: ArtPoint;
  label: string;
  children?: ReactNode;
};

const floorPercentX = (px: number) => `${(px / FLOOR_IMAGE.width) * 100}%`;
const floorPercentY = (px: number) => `${(px / FLOOR_IMAGE.height) * 100}%`;

// An object drawn on the floor at the floor's own pixel scale. Its parts (sprite frames) sit inside,
// positioned in the object's pixels. The whole object is one image to assistive tech, named by `label`.
const CustomOfficeObject = ({ art, spot, label, children }: CustomOfficeObjectProps) => (
  <div
    role="img"
    aria-label={label}
    className="absolute"
    style={{
      left: floorPercentX(spot.x),
      top: floorPercentY(spot.y),
      width: floorPercentX(art.width),
      height: floorPercentY(art.height),
    }}
  >
    <Image src={art.src} alt="" fill unoptimized className="[image-rendering:pixelated]" />
    {children}
  </div>
);

export default CustomOfficeObject;
