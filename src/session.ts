export const backgroundLimitMs = 15 * 60 * 1000;

// A backgrounded demo should not reopen a previous user's cabinet indefinitely.
export function shouldReenter(leftAt: number | undefined, now: number): boolean {
  if (leftAt === undefined) return false;
  return !Number.isFinite(leftAt) || !Number.isFinite(now) || now < leftAt || now - leftAt >= backgroundLimitMs;
}
