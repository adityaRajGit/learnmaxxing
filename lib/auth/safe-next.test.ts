import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-next";

const origin = "http://localhost:3000";

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/dashboard", origin)).toBe("/dashboard");
    expect(safeNextPath("/profile?x=1", origin)).toBe("/profile?x=1");
  });
  it.each([
    null,
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "https://evil.example",
    "javascript:alert(1)",
  ])("falls back for %j", (next) => {
    expect(safeNextPath(next, origin)).toBe("/dashboard");
  });
});
