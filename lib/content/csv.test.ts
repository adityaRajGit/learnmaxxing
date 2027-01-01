import { readFileSync } from "node:fs";
import { parseQuestionsCsv } from "./csv";

const HEADER = "question,option_a,option_b,option_c,option_d,correct,explanation";
const csv = (...rows: string[]) => [HEADER, ...rows].join("\n");
const errors = (text: string) => parseQuestionsCsv(text).errors;

test("the downloadable template imports", () => {
  const { questions } = parseQuestionsCsv(readFileSync("public/questions-template.csv", "utf8"));
  expect(questions).toHaveLength(3);
  expect(questions![1].options[0]).toBe("Paris, France");
});
test("quoted commas, quotes and line breaks survive", () => {
  const { questions } = parseQuestionsCsv(csv('"Say ""hi"",\nthen?","Paris, France",b,c,d,a,'));
  expect(questions).toEqual([{ text: 'Say "hi",\nthen?', options: ["Paris, France", "b", "c", "d"], correctIndex: 0, explanation: null }]);
});
test("headers in any order and case, unknown columns ignored, byte order mark and Windows line ends", () => {
  const { questions } = parseQuestionsCsv("\uFEFFCorrect,time_sec, Option_A ,OPTION_B,option_c,option_d,Question\r\nd,20,1,2,3,4,Q?\r\n");
  expect(questions).toEqual([{ text: "Q?", options: ["1", "2", "3", "4"], correctIndex: 3, explanation: null }]);
});
test("problems name the spreadsheet row, counting empty rows", () => {
  expect(errors(csv("Q1,a,b,c,d,A,", "", ",,,,,,", "Q2,a,b,c,d,E,", "Q3,a,a,c,,B,"))).toEqual([
    'Row 5: correct must be A–D (got "E")',
    "Row 6: Option B is the same as option A.",
    "Row 6: Option D must be 1–200 characters.",
  ]);
});
test("a missing answer and a short row are reported", () => {
  expect(errors(csv("Q1,a,b,c,d,,"))).toEqual(['Row 2: correct must be A–D (got "")']);
  expect(errors(csv("Q1,a,b"))).toHaveLength(3);
});
test("an unquoted comma is caught instead of shifting the options", () => {
  expect(errors(csv("Capital?,Paris, France,Rome,Oslo,Bern,A,Why"))?.[0]).toMatch(/^Row 2: has more values than the first row/);
});
test("extra empty cells at the end are fine", () => {
  expect(parseQuestionsCsv(csv("Q1,a,b,c,d,A,,,")).questions).toHaveLength(1);
});
test("an unclosed quote is one clear problem", () => {
  expect(errors(csv('"Q1,a,b,c,d,A,', "Q2,a,b,c,d,A,"))).toEqual([expect.stringMatching(/^Row 2: a quote/)]);
});
test("column problems", () => {
  expect(errors("question,option_a\nQ,a")?.[0]).toBe("The first row must name the columns. Missing: option_b, option_c, option_d, correct.");
  expect(errors(HEADER.replaceAll(",", ";"))?.[0]).toMatch(/commas, not semicolons/);
  expect(errors(`${HEADER},Question\nQ,a,b,c,d,A,,Q`)).toEqual(["The column question appears twice."]);
});
test("empty files and the 500 question limit", () => {
  expect(errors("")?.[0]).toMatch(/must name the columns/);
  expect(errors(HEADER)).toEqual(["The file has no questions."]);
  const rows = (n: number) => csv(...Array.from({ length: n }, (_, i) => `Q${i},a,b,c,d,A,`));
  expect(parseQuestionsCsv(rows(500)).questions).toHaveLength(500);
  expect(errors(rows(501))).toEqual(["The file has 501 questions. The limit is 500."]);
});
test("long problem lists are cut at 50", () => {
  const list = errors(csv(...Array.from({ length: 60 }, () => "Q,a,b,c,d,X,")))!;
  expect(list).toHaveLength(51);
  expect(list[50]).toBe("…and 10 more problems.");
});
