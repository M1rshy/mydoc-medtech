export function horizontalDrag(dx: number, dy: number, touches: number) {
  return touches === 1 && Math.abs(dx) > 13 && Math.abs(dx) > Math.abs(dy) * 1.7;
}

export function swipeTarget(index: number, total: number, dx: number, dy: number, velocity: number, width: number) {
  if (!horizontalDrag(dx, dy, 1)) return index;
  const threshold = Math.max(46, Math.min(96, width * 0.19));
  const flick = Math.abs(dx) > 24 && Math.abs(velocity) > 0.5 && Math.sign(dx) === Math.sign(velocity);
  if (Math.abs(dx) < threshold && !flick) return index;
  return Math.max(0, Math.min(total - 1, index - Math.sign(dx)));
}

// Keep a single page in reach and resist drags outside the first/last page.
export function swipePosition(index: number, total: number, dx: number, width: number) {
  if (width <= 0 || total < 2) return index;
  const delta = -dx / width;
  if ((index === 0 && delta < 0) || (index === total - 1 && delta > 0)) {
    return index + 0.1 * Math.tanh(delta * 2.3);
  }
  return index + Math.max(-1, Math.min(1, delta));
}
