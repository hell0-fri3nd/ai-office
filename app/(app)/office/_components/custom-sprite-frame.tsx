import type { ArtPoint, ObjectArt, SpriteSheet } from '../_lib/office-objects';

type CustomSpriteFrameProps = {
  sheet: SpriteSheet;
  frame: number;
  row?: number;
  // Where the frame's top-left sits, in the parent object's pixels.
  at: ArtPoint;
  parent: Pick<ObjectArt, 'width' | 'height'>;
};

const share = (part: number, whole: number) => `${(part / whole) * 100}%`;
const step = (index: number, count: number) => (count > 1 ? `${(index / (count - 1)) * 100}%` : '0%');

// One frame of a sprite sheet, cut out with background-position so the browser never resamples it.
const CustomSpriteFrame = ({ sheet, frame, row = 0, at, parent }: CustomSpriteFrameProps) => (
  <span
    aria-hidden
    className="absolute [image-rendering:pixelated]"
    style={{
      left: share(at.x, parent.width),
      top: share(at.y, parent.height),
      width: share(sheet.frameWidth, parent.width),
      height: share(sheet.frameHeight, parent.height),
      backgroundImage: `url(${sheet.src})`,
      backgroundSize: `${sheet.frames * 100}% ${sheet.rows * 100}%`,
      backgroundPosition: `${step(frame, sheet.frames)} ${step(row, sheet.rows)}`,
    }}
  />
);

export default CustomSpriteFrame;
