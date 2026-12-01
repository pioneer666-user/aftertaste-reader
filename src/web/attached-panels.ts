import type { Point, Size, Viewport } from '../core/canvas-layout.js';
import { canvasCurve, type CardBounds } from '../core/canvas-routing.js';

export const previewSize = { width: 326, height: 214, gap: 10 };
export const tutorialWidth = 350;
export const tutorialFadeX = 22;
export const sourceSize = { width: 410, height: 266 };

export function canvasTransform({ x, y, zoom }: Viewport) {
  return `translate(${x}px, ${y}px) scale(${zoom})`;
}

export function canvasBounds(rect: CardBounds, { x, y, zoom }: Viewport): CardBounds {
  return { x: (rect.x - x) / zoom, y: (rect.y - y) / zoom, width: rect.width / zoom, height: rect.height / zoom };
}

export function canvasDrag(event: Point, start: Point, zoom: number): Point {
  return { x: (event.x - start.x) / zoom, y: (event.y - start.y) / zoom };
}

export function resizeSource(size: Size, delta: Point): Size {
  return { width: Math.max(240, size.width + delta.x), height: Math.max(165, size.height + delta.y) };
}

export function placeTutorial(area: CardBounds, focus: CardBounds, size: Size, reservePreview: boolean): Point {
  const gap = 14;
  const previewOverhang = Math.max(0, (previewSize.width - focus.width) / 2);
  const sideGap = reservePreview ? gap + previewOverhang + tutorialFadeX : gap;
  const right = focus.x + focus.width + sideGap, left = focus.x - sideGap - size.width;
  const top = focus.y - gap - size.height;
  const lastX = area.x + area.width - size.width, lastY = area.y + area.height - size.height;
  const y = fit(top, area.y, lastY);
  if (reservePreview || y === top) {
    if (right >= area.x && right <= lastX) return { x: right - focus.x, y: y - focus.y };
    if (left >= area.x && left <= lastX) return { x: left - focus.x, y: y - focus.y };
  }
  return { x: fit(right, area.x, lastX) - focus.x, y: y - focus.y };
}

export function placeSource(area: CardBounds, node: CardBounds, note: CardBounds | undefined): Point {
  const { width, height } = sourceSize;
  const bottom = node.y + Math.max(node.height, note ? note.y + note.height : 0);
  const below = bottom + 14, above = node.y - height - 14;
  const lastY = area.y + area.height - height;
  return {
    x: fit(node.x + node.width / 2 - 36, area.x, area.x + area.width - width) - node.x,
    y: fit(below > lastY && above >= area.y ? above : below, area.y, lastY) - node.y,
  };
}

export function sourceFits(area: CardBounds | undefined) {
  return !!area && area.width >= sourceSize.width && area.height >= sourceSize.height;
}

function fit(value: number, first: number, last: number) {
  return Math.max(first, Math.min(last, value));
}

export function attachedBounds(anchor: Point, offset: Point, size: Size): CardBounds {
  return { x: anchor.x + offset.x, y: anchor.y + offset.y, ...size };
}

export function overlapsCanvas(box: CardBounds, area: CardBounds) {
  return box.x + box.width > area.x && box.y + box.height > area.y &&
    box.x < area.x + area.width && box.y < area.y + area.height;
}

export function attachedLeader(anchor: CardBounds, box: CardBounds) {
  const dx = box.x + box.width / 2 - (anchor.x + anchor.width / 2);
  const dy = box.y + box.height / 2 - (anchor.y + anchor.height / 2);
  if (!dx && !dy) return;
  const start = facingPort(anchor, dx, dy), end = facingPort(box, -dx, -dy);
  return { start: start.point, end: end.point, path: canvasCurve(start, end) };
}

function facingPort(box: CardBounds, dx: number, dy: number) {
  const halfWidth = box.width / 2, halfHeight = box.height / 2;
  const horizontal = Math.abs(dx) * halfHeight >= Math.abs(dy) * halfWidth;
  const distance = horizontal ? halfWidth / Math.abs(dx) : halfHeight / Math.abs(dy);
  return {
    point: { x: box.x + halfWidth + dx * distance, y: box.y + halfHeight + dy * distance },
    normal: horizontal ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) },
  };
}
