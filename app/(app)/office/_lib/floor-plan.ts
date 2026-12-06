export const FLOOR_IMAGE = {
  src: '/assets/floor/diagonal-view.png',
  width: 1913,
  height: 1064,
} as const;

// Measured on the floor image (1913×1064): the back corner of the floor and the 2:1 isometric scale.
// The floor is 32 m wide and 31.3 m deep: back half (cafeteria, rest & arcade) y 0-14.4,
// corridor y 14.4-16.2, front half (SOC office, pickleball) y 16.2-31.3.
const ISO_ORIGIN_PX = { x: 948, y: 101 } as const;
const ISO_PX_PER_M = 29.8;

export type FloorPoint = { x: number; y: number };

export type FloorRect = { x0: number; y0: number; x1: number; y1: number };

export type ImageRect = { x: number; y: number; width: number; height: number };

export type ScreenPoint = { leftPercent: number; topPercent: number };

export const projectToImagePx =({ x, y }: FloorPoint) => ({
  x: ISO_ORIGIN_PX.x + (x - y) * ISO_PX_PER_M,
  y: ISO_ORIGIN_PX.y + ((x + y) * ISO_PX_PER_M) / 2,
});

// The floor point under a floor-image pixel.
export const imagePxToFloor = ({ x, y }: FloorPoint): FloorPoint => {
  const across = (x - ISO_ORIGIN_PX.x) / ISO_PX_PER_M;
  const down = (2 * (y - ISO_ORIGIN_PX.y)) / ISO_PX_PER_M;
  return { x: (down + across) / 2, y: (down - across) / 2 };
};

export const imagePxToMeters = (px: number) => px / ISO_PX_PER_M;

// A point raised off the floor, such as the top of a piece of furniture.
export const projectRaisedToImagePx = (point: FloorPoint, heightM: number) => {
  const px = projectToImagePx(point);
  return { x: px.x, y: px.y - heightM * ISO_PX_PER_M };
};

export const projectToScreen = (point: FloorPoint): ScreenPoint => {
  const px = projectToImagePx(point);
  return {
    leftPercent: (px.x / FLOOR_IMAGE.width) * 100,
    topPercent: (px.y / FLOOR_IMAGE.height) * 100,
  };
};

export const metersToFloorWidthPercent = (meters: number) =>
  ((meters * ISO_PX_PER_M) / FLOOR_IMAGE.width) * 100;

export const AVATAR_HEIGHT_M = 1.8;

export const WHOLE_FLOOR_CROP: ImageRect = { x: 0, y: 0, width: FLOOR_IMAGE.width, height: FLOOR_IMAGE.height };

const CROP_PADDING_PX = 24;
// Back walls and tall furniture rise above the floor outline.
const CROP_HEADROOM_PX = 90;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// Frames an area at the image's own aspect ratio, so zooming never changes the frame's size.
export const cropForArea = ({ x0, y0, x1, y1 }: FloorRect): ImageRect => {
  const corners = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x0, y: y1 },
    { x: x1, y: y1 },
  ].map(projectToImagePx);
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const left = Math.min(...xs) - CROP_PADDING_PX;
  const right = Math.max(...xs) + CROP_PADDING_PX;
  const top = Math.min(...ys) - CROP_HEADROOM_PX;
  const bottom = Math.max(...ys) + CROP_PADDING_PX;

  const aspect = FLOOR_IMAGE.width / FLOOR_IMAGE.height;
  const fitWidth = Math.max(right - left, (bottom - top) * aspect);
  const width = Math.min(fitWidth, FLOOR_IMAGE.width);
  const height = width / aspect;

  return {
    x: clamp((left + right) / 2 - width / 2, 0, FLOOR_IMAGE.width - width),
    y: clamp((top + bottom) / 2 - height / 2, 0, FLOOR_IMAGE.height - height),
    width,
    height,
  };
};

export const cropLayout = (crop: ImageRect) => {
  const scale = FLOOR_IMAGE.width / crop.width;
  return {
    widthPercent: scale * 100,
    leftPercent: (-crop.x / FLOOR_IMAGE.width) * scale * 100,
    topPercent: (-crop.y / FLOOR_IMAGE.height) * scale * 100,
  };
};

// Free zoom and pan: the frame keeps the image's aspect ratio and never leaves the image.
export const MIN_CROP_WIDTH_PX = 320;
const ASPECT = FLOOR_IMAGE.width / FLOOR_IMAGE.height;

const keepInImage = (crop: ImageRect): ImageRect => ({
  ...crop,
  x: clamp(crop.x, 0, FLOOR_IMAGE.width - crop.width),
  y: clamp(crop.y, 0, FLOOR_IMAGE.height - crop.height),
});

// Scales the frame by factor (below 1 zooms in) around a point given as fractions of the frame.
export const zoomCrop = (crop: ImageRect, factor: number, fx = 0.5, fy = 0.5): ImageRect => {
  const width = clamp(crop.width * factor, MIN_CROP_WIDTH_PX, FLOOR_IMAGE.width);
  const height = width / ASPECT;
  return keepInImage({
    x: crop.x + fx * (crop.width - width),
    y: crop.y + fy * (crop.height - height),
    width,
    height,
  });
};

// Moves the frame by a distance in image pixels.
export const panCrop = (crop: ImageRect, dx: number, dy: number): ImageRect =>
  keepInImage({ ...crop, x: crop.x + dx, y: crop.y + dy });

export const isWholeFloor = (crop: ImageRect) => crop.width >= FLOOR_IMAGE.width - 0.5;

const EDGE_MARGIN_PX = 40;

export const isPointInCrop = (point: FloorPoint, crop: ImageRect) => {
  const px = projectToImagePx(point);
  return (
    px.x >= crop.x + EDGE_MARGIN_PX &&
    px.x <= crop.x + crop.width - EDGE_MARGIN_PX &&
    px.y >= crop.y + EDGE_MARGIN_PX / 2 &&
    px.y <= crop.y + crop.height - EDGE_MARGIN_PX / 2
  );
};
