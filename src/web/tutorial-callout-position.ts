type Side = 'top' | 'bottom' | 'left' | 'right';
type Bounds = Pick<DOMRectReadOnly, 'left' | 'right' | 'top' | 'bottom'>;
export type CalloutPosition = { side: Side; x: number; y: number; width: number; height: number; score: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const gap = 14;

export function placeCallout(area: Bounds, anchor: Bounds, hard: Bounds[], soft: Bounds[],
  width: number, height: number, minimum: number, preferred?: Side, dragging = false): CalloutPosition | undefined {
  const cx = (anchor.left + anchor.right) / 2, cy = (anchor.top + anchor.bottom) / 2;
  const positions = [cx - width / 2, area.left, area.right - width, anchor.left - width - gap, anchor.right + gap,
    ...hard.flatMap(r => [r.left - width, r.right])];
  let best: CalloutPosition | undefined, fallback: CalloutPosition | undefined;
  for (const x of new Set(positions.map(x => clamp(x, area.left, area.right - width)))) {
    const blocked = hard.filter(r => r.left < x + width && r.right > x).sort((a, b) => a.top - b.top);
    let start = area.top;
    for (const obstacle of [...blocked, { top: area.bottom, bottom: area.bottom }]) {
      const end = Math.min(obstacle.top, area.bottom);
      for (const side of end - start < minimum ? [] : ['top', 'bottom', 'left', 'right'] as const) {
        if (side === 'left' && x + width > anchor.left - gap || side === 'right' && x < anchor.right + gap) continue;
        const top = side === 'bottom' ? Math.max(start, anchor.bottom + gap) : start;
        const bottom = side === 'top' ? Math.min(end, anchor.top - gap) : end;
        const room = Math.min(height, bottom - top);
        if (room < minimum) continue;
        const y = clamp(side === 'top' ? anchor.top - gap - room : side === 'bottom' ? anchor.bottom + gap
          : cy - room / 2, top, bottom - room);
        const dx = Math.max(x - anchor.right, anchor.left - x - width, 0);
        const dy = Math.max(y - anchor.bottom, anchor.top - y - room, 0);
        const crossed = soft.filter(r => r.left < x + width && r.right > x && r.top < y + room && r.bottom > y).length;
        const score = (height - room) * 8 + Math.hypot(dx, dy) + Math.abs(x + width / 2 - cx) * .18 +
          crossed * 18 + (side === preferred ? (dragging && room === height ? -2000 : -45) : side === 'top' ? 0 : 18);
        if (!best || score < best.score) best = { side, x, y, width, height: room, score };
      }
      // When the focus is outside the drawable area or the four sides are crowded, use any remaining gap.
      if (end - start >= minimum && !best) {
        const room = Math.min(height, end - start), y = clamp(cy - room / 2, start, end - room);
        const score = (height - room) * 8 + Math.hypot(x + width / 2 - cx, y + room / 2 - cy) + 85;
        if (!fallback || score < fallback.score) fallback = { side: y < cy ? 'top' : 'bottom', x, y, width, height: room, score };
      }
      start = Math.max(start, obstacle.bottom);
      if (start >= area.bottom) break;
    }
  }
  return best ?? fallback;
}

export function calloutLeader(box: CalloutPosition, anchor: Bounds, origin: Bounds) {
  const x = clamp((anchor.left + anchor.right) / 2, box.x + 9, box.x + box.width - 9);
  const y = clamp((anchor.top + anchor.bottom) / 2, box.y + 9, box.y + box.height - 9);
  const tx = clamp(x, anchor.left + 2, anchor.right - 2);
  const ty = clamp(y, anchor.top + 2, anchor.bottom - 2);
  const dx = tx - x, dy = ty - y;
  if (!dx && !dy) return;
  const length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
  const endX = tx - origin.left - ux * 7, endY = ty - origin.top - uy * 7;
  const run = clamp(length - 16, 8, 54), bend = Math.min(7, run / 3);
  const startX = endX - ux * run, startY = endY - uy * run;
  const controlX = (startX + endX) / 2 - uy * bend, controlY = (startY + endY) / 2 + ux * bend;
  return { path: `M ${startX} ${startY} Q ${controlX} ${controlY} ${endX} ${endY}`, x: endX, y: endY };
}
