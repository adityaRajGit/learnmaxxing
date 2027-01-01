import { vi } from "vitest";
import { isValidGameCode } from "./code";
import { randomGameCode, withFreshCode } from "./new-code";

const taken = { error: { code: "23505", message: 'duplicate key value violates unique constraint "games_code_key"' } };

test("random codes are valid and vary", () => {
  const codes = Array.from({ length: 200 }, randomGameCode);
  expect(codes.every(isValidGameCode)).toBe(true);
  expect(new Set(codes).size).toBeGreaterThan(190);
});
test("a taken code is replaced by the next one", async () => {
  const codes = ["AAAAAA", "BBBBBB", "CCCCCC"];
  const insert = vi.fn(async (code: string) => (code === "CCCCCC" ? { error: null } : taken));
  await expect(withFreshCode(insert, () => codes.shift()!)).resolves.toBe("CCCCCC");
  expect(insert).toHaveBeenCalledTimes(3);
});
test("gives up after 5 taken codes", async () => {
  const insert = vi.fn(async () => taken);
  await expect(withFreshCode(insert)).rejects.toBe(taken.error);
  expect(insert).toHaveBeenCalledTimes(5);
});
test("other errors are not retried", async () => {
  const insert = vi.fn(async () => ({ error: { code: "P0001", message: "no_playable_questions" } }));
  await expect(withFreshCode(insert)).rejects.toMatchObject({ message: "no_playable_questions" });
  expect(insert).toHaveBeenCalledTimes(1);
});
