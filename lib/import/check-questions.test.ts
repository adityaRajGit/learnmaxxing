import { pickQuestions } from "./check-questions";

const good = (n: number) => ({ text: `Question ${n}?`, options: [`right ${n}`, "b", "c", "d"], correct: 0, explanation: "Because.", source_quote: `Fact ${n}.` });
const pick = (questions: unknown[], max = 10) => pickQuestions({ questions }, max);

test("keeps good questions in order, with the right answer still right", () => {
  const drafts = pick([good(1), good(2), good(3)]);
  expect(drafts.map((d) => d.text)).toEqual(["Question 1?", "Question 2?", "Question 3?"]);
  drafts.forEach((d, i) => {
    expect(d.options[d.correctIndex]).toBe(`right ${i + 1}`);
    expect([...d.options].sort()).toEqual(["b", "c", "d", `right ${i + 1}`]);
    expect(d).toMatchObject({ explanation: "Because.", sourceQuote: `Fact ${i + 1}.` });
  });
});
test("correct answers are spread evenly over A to D, in no fixed order", () => {
  const places = () => pick(Array.from({ length: 20 }, (_, i) => good(i)), 20).map((d) => d.correctIndex);
  for (const n of [0, 1, 2, 3]) expect(places().filter((p) => p === n)).toHaveLength(5);
  expect(new Set(Array.from({ length: 20 }, () => places().join(""))).size).toBeGreaterThan(1);
});
test("drops questions that break a rule", () => {
  const bad = [
    { ...good(2), text: " " }, { ...good(2), text: "x".repeat(501) }, { ...good(2), options: ["a", "b", "c"] }, { ...good(2), options: ["a", "A ", "c", "d"] },
    { ...good(2), options: ["a", "", "c", "d"] }, { ...good(2), options: ["a", "b", "c", "x".repeat(201)] }, { ...good(2), options: "abcd" },
    { ...good(2), correct: 4 }, { ...good(2), correct: 1.5 }, { ...good(2), correct: "0" }, null, "text", 7,
  ];
  expect(pick([good(1), ...bad, good(3)], 30).map((d) => d.text)).toEqual(["Question 1?", "Question 3?"]);
});
test("drops repeated questions and everything over the number asked for", () => {
  expect(pick([good(1), { ...good(2), text: " question  1 " }, good(2), good(3)], 2).map((d) => d.text)).toEqual(["Question 1?", "Question 2?"]);
  expect(pick([{ ...good(1), text: "What is 2 + 2?" }, { ...good(1), text: "What is 2 - 2?" }])).toHaveLength(2);
});
test("cuts long explanations and quotes, and does without missing ones", () => {
  const [long, none] = pick([{ ...good(1), explanation: "🙂".repeat(1001), source_quote: "\0" + "x".repeat(1001) }, { ...good(2), explanation: null, source_quote: " " }]);
  expect([...long.explanation!]).toHaveLength(1000);
  expect(long.sourceQuote).toBe("x".repeat(1000));
  expect(none).toMatchObject({ explanation: null, sourceQuote: null });
});
test("nonsense gives no questions", () => {
  for (const answer of [null, undefined, "x", [], {}, { questions: "x" }]) expect(pickQuestions(answer, 5)).toEqual([]);
});
