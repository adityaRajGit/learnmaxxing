import { readFileSync } from "node:fs";
import { contrastRatio } from "./contrast";
import { FOCUS_PAIRS, PALETTE, TEXT_PAIRS } from "./palette";

test("white on black is 21:1", () => {
  expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 1);
});
test("a colour on itself is 1:1", () => {
  expect(contrastRatio("#3a1f7a", "#3a1f7a")).toBeCloseTo(1, 5);
});
test("the palette has the same colours as the stylesheet", () => {
  const css = readFileSync("app/globals.css", "utf8");
  expect(Object.fromEntries([...css.matchAll(/--color-([\w-]+): (#\w+);/g)].map(([, name, value]) => [name, value]))).toEqual(PALETTE);
});
test.each(TEXT_PAIRS)("%s on %s passes WCAG AA (>= 4.5)", (fg, bg) => {
  expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
});
test.each(FOCUS_PAIRS)("focus ring %s on %s is visible (>= 3)", (ring, bg) => {
  expect(contrastRatio(ring, bg)).toBeGreaterThanOrEqual(3);
});
