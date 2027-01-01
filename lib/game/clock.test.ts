import { expect, test } from "vitest";
import { pickClock, readClock, secondsLeft } from "./clock";

const at = (ms: number) => new Date(ms).toISOString();

test("the offset is measured at the middle of the request", () => {
  expect(readClock(at(10_000), 4_900, 5_100)).toEqual({ offset: 5_000, trip: 200 });
});

test("the fastest request wins, unless the device's clock was changed", () => {
  const good = { offset: 100, trip: 40 };
  expect(pickClock(null, good)).toBe(good);
  const faster = { offset: 90, trip: 30 };
  expect(pickClock(good, faster)).toBe(faster);
  expect(pickClock(good, { offset: 900, trip: 2000 })).toBe(good);
  const changed = { offset: 60_000, trip: 80 };
  expect(pickClock(good, changed)).toBe(changed);
});

test("seconds left use the server clock, round up and stop at 0", () => {
  expect(secondsLeft(at(20_000), 5_000, 5_000)).toBe(10);
  expect(secondsLeft(at(20_000), 5_000, 5_001)).toBe(10);
  expect(secondsLeft(at(20_000), 5_000, 14_999)).toBe(1);
  expect(secondsLeft(at(20_000), 5_000, 15_000)).toBe(0);
  expect(secondsLeft(at(20_000), 5_000, 99_000)).toBe(0);
});
