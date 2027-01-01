import { checkQuestion } from "./question-rules";

const good = { text: "Capital of France?", options: ["Paris", "Rome", "Berlin", "Madrid"], correctIndex: 0 };
const fields = (change: object) => checkQuestion({ ...good, ...change }).problems?.map((p) => p.field);

test("trims and keeps a valid question", () => {
  expect(checkQuestion({ text: " Q?\n", options: [" a", "b ", "c", "d"], correctIndex: 3, explanation: "  " }).value)
    .toEqual({ text: "Q?", options: ["a", "b", "c", "d"], correctIndex: 3, explanation: null });
  expect(checkQuestion({ ...good, explanation: " Since 987. " }).value?.explanation).toBe("Since 987.");
});
test("limits are inclusive and count an emoji as one character", () => {
  expect(fields({ text: "🧪".repeat(500), options: ["a".repeat(200), "b", "c", "d"], explanation: "e".repeat(1000) })).toBeUndefined();
  expect(fields({ text: "x".repeat(501) })).toEqual(["text"]);
  expect(fields({ options: ["a".repeat(201), "b", "c", "d"] })).toEqual(["options.0"]);
  expect(fields({ explanation: "e".repeat(1001) })).toEqual(["explanation"]);
});
test.each([
  ["blank text", { text: " \t" }, ["text"]],
  ["text that is not a string", { text: 5 }, ["text"]],
  ["three options", { options: ["a", "b", "c"] }, ["options"]],
  ["five options", { options: ["a", "b", "c", "d", "e"] }, ["options"]],
  ["options that are not a list", { options: "abcd" }, ["options"]],
  ["a blank option", { options: ["a", " ", "c", "d"] }, ["options.1"]],
  ["duplicates ignoring case and spaces", { options: ["Paris", "Rome", " paris ", "Oslo"] }, ["options.2"]],
  ["correct index 4", { correctIndex: 4 }, ["correctIndex"]],
  ["correct index -1", { correctIndex: -1 }, ["correctIndex"]],
  ["correct index 1.5", { correctIndex: 1.5 }, ["correctIndex"]],
  ["correct index as text", { correctIndex: "1" }, ["correctIndex"]],
  ["no correct answer", { correctIndex: undefined }, ["correctIndex"]],
  ["an explanation that is not a string", { explanation: 7 }, ["explanation"]],
  ["a null byte", { text: "a\0" }, ["text"]],
])("rejects %s", (_, change, expected) => expect(fields(change)).toEqual(expected));
test("reports every problem at once", () => {
  expect(checkQuestion({}).problems?.map((p) => p.field)).toEqual(["text", "options", "correctIndex"]);
});
