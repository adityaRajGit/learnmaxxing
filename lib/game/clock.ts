/** How far the server's clock is ahead of this device's, and how long the request that measured it took. In ms. */
export type Clock = { offset: number; trip: number };

/** Assumes the server read its clock halfway through the request, so it is wrong by at most half the trip. */
export function readClock(serverNow: string, sent: number, received: number): Clock {
  return { offset: Date.parse(serverNow) - (sent + received) / 2, trip: received - sent };
}

/** Keeps the more exact reading, unless the two can't both be right: then the device's clock was changed. */
export function pickClock(old: Clock | null, next: Clock): Clock {
  if (!old || next.trip <= old.trip) return next;
  return Math.abs(next.offset - old.offset) > (next.trip + old.trip) / 2 ? next : old;
}

export function secondsLeft(deadline: string, offset: number, now = Date.now()): number {
  return Math.max(0, Math.ceil((Date.parse(deadline) - now - offset) / 1000));
}
