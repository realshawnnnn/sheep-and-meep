import type { Pose } from './pages';

export type Size = { width: number; height: number };

export const minScale = 0.6;
export const maxScale = 2;

export function cardSize(size: Size, scale = 1, sticker = false) {
  if (sticker) {
    const side = Math.min(size.width, size.height) * 0.28 * scale;
    return { width: side, height: side };
  }
  const width = Math.min(size.width, size.height) * 0.40 * scale;
  return { width, height: width * 1.15 };
}

function extent(pose: Pose, size: Size, sticker = false, textSize?: Size) {
  const scale = pose.scale ?? 1;
  const card = textSize ? { width: textSize.width * scale, height: textSize.height * scale }
    : cardSize(size, scale, sticker);
  const radians = pose.rotation * Math.PI / 180;
  const c = Math.abs(Math.cos(radians)), s = Math.abs(Math.sin(radians));
  return { width: card.width * c + card.height * s, height: card.width * s + card.height * c };
}

export function frame(pose: Pose, size: Size, sticker = false, textSize?: Size): Pose {
  let limit = maxScale;
  if (textSize) {
    const bounds = extent({ ...pose, scale: 1 }, size, false, textSize);
    limit = Math.min(size.width / bounds.width, size.height / bounds.height);
  }
  const scale = Math.min(limit, Math.max(minScale, pose.scale ?? 1));
  const box = extent({ ...pose, scale }, size, sticker, textSize);
  const padX = 50 * box.width / size.width, padY = 50 * box.height / size.height;
  return {
    x_pct: Math.max(padX, Math.min(100 - padX, pose.x_pct)),
    y_pct: Math.max(padY, Math.min(100 - padY, pose.y_pct)),
    rotation: pose.rotation % 360,
    scale,
  };
}

export function overlaps(a: Pose, b: Pose, size: Size) {
  function bounds(pose: Pose) {
    const { width, height } = extent(pose, size);
    const center = frame(pose, size);
    const left = center.x_pct * size.width / 100 - width / 2;
    const top = center.y_pct * size.height / 100 - height / 2;
    return { left, top, right: left + width, bottom: top + height, area: width * height };
  }
  const p = bounds(a), q = bounds(b);
  const width = Math.max(0, Math.min(p.right, q.right) - Math.max(p.left, q.left));
  const height = Math.max(0, Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top));
  return width * height / Math.min(p.area, q.area);
}
