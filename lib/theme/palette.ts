/** The colours of app/globals.css, for the contrast tests. */
export const PALETTE = {
  paper: "#e8f1ff",
  grid: "#cfe0f7",
  ink: "#15161e",
  accent: "#ffd60a",
  pop: "#ff7a5c",
  "answer-a": "#ff9385",
  "answer-b": "#6fd6c2",
  "answer-c": "#ffcf4a",
  "answer-d": "#bda8ff",
  sky: "#9fd0ff",
  cream: "#fff8d6",
  mute: "#dde6f2",
  rule: "#b9cbe6",
  fold: "#8ea6c8",
  focus: "#2557d6",
  good: "#14653a",
  bad: "#b3261e",
} as const;

const P = PALETTE;
const WHITE = "#ffffff";

/** [foreground, background] pairs of text, which must meet WCAG AA. */
export const TEXT_PAIRS: ReadonlyArray<readonly [fg: string, bg: string]> = [
  ...[P.paper, P.grid, WHITE, P.accent, P.pop, P["answer-a"], P["answer-b"], P["answer-c"], P["answer-d"], P.sky, P.cream, P.mute].map((bg) => [P.ink, bg] as const),
  [P.good, WHITE],
  [P.bad, WHITE],
  [P.bad, P.paper],
  [P.bad, P.grid],
  [WHITE, P.ink],
  [WHITE, P.bad],
];

/** The focus ring must stand out from what is around it. */
export const FOCUS_PAIRS: ReadonlyArray<readonly [ring: string, bg: string]> = [P.paper, P.grid, WHITE, P.accent].map((bg) => [P.focus, bg] as const);
