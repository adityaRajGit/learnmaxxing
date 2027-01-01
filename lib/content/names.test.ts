import { cleanIcon, cleanName } from "./names";

test("cleanName trims all whitespace", () => {
  expect(cleanName(" \t Chemistry\n", 60, "Topic name")).toBe("Chemistry");
});
test.each([["empty", ""], ["blank", " \n\t "], ["too long", "x".repeat(61)], ["a number", 7], ["missing", undefined], ["null byte", "a\0b"]])(
  "cleanName rejects %s", (_, value) => {
    expect(() => cleanName(value, 60, "Topic name")).toThrow("Topic name must be 1–60 characters.");
  });
test("cleanName counts an emoji as one character", () => {
  expect(cleanName("🧪".repeat(60), 60, "Topic name")).toHaveLength(120);
});
test("cleanIcon accepts listed icons only", () => {
  expect(cleanIcon("flask")).toBe("flask");
  expect(() => cleanIcon("<svg>")).toThrow("Pick an icon from the list.");
  expect(() => cleanIcon("toString")).toThrow();
  expect(() => cleanIcon(null)).toThrow();
});
