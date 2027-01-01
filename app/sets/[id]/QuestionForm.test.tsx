import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Question } from "@/lib/content/types";
import { QuestionForm } from "./QuestionForm";

async function fill(options = ["Paris", "Rome", "Berlin", "Madrid"]) {
  await userEvent.type(screen.getByLabelText("Question"), "Capital of France?");
  for (const [i, letter] of ["A", "B", "C", "D"].entries()) await userEvent.type(screen.getByLabelText(`Option ${letter}`), options[i]);
}

test("shows every problem, focuses the first, and doesn't save", async () => {
  const onSave = vi.fn();
  render(<QuestionForm onSave={onSave} onCancel={() => {}} />);
  await userEvent.click(screen.getByRole("button", { name: "Add question" }));
  expect(screen.getByText("Question must be 1–500 characters.")).toBeInTheDocument();
  expect(screen.getByText("Option D must be 1–200 characters.")).toBeInTheDocument();
  expect(screen.getByText("Pick the correct answer.")).toBeInTheDocument();
  expect(screen.getByLabelText("Question")).toHaveFocus();
  expect(screen.getByLabelText("Question")).toHaveAccessibleDescription("Question must be 1–500 characters.");
  expect(onSave).not.toHaveBeenCalled();
});

test("names the option that repeats another", async () => {
  const onSave = vi.fn();
  render(<QuestionForm onSave={onSave} onCancel={() => {}} />);
  await fill(["Paris", "Rome", "paris ", "Madrid"]);
  await userEvent.click(screen.getByRole("radio", { name: "A is correct" }));
  await userEvent.click(screen.getByRole("button", { name: "Add question" }));
  expect(screen.getByText("Option C is the same as option A.")).toBeInTheDocument();
  expect(onSave).not.toHaveBeenCalled();
});

test("saves, then clears for the next question", async () => {
  const onSave = vi.fn(async () => undefined);
  render(<QuestionForm onSave={onSave} onCancel={() => {}} />);
  await fill();
  await userEvent.click(screen.getByRole("radio", { name: "B is correct" }));
  await userEvent.click(screen.getByRole("button", { name: "Add question" }));
  expect(onSave).toHaveBeenCalledWith({ text: "Capital of France?", options: ["Paris", "Rome", "Berlin", "Madrid"], correctIndex: 1, explanation: null });
  expect(screen.getByLabelText("Question")).toHaveValue("");
  expect(screen.getByLabelText("Question")).toHaveFocus();
  expect(screen.getByRole("radio", { name: "B is correct" })).not.toBeChecked();
});

test("editing starts from the question and keeps the text when the server refuses", async () => {
  const question: Question = { id: "1", text: "Old", options: ["a", "b", "c", "d"], correctIndex: 2, explanation: null, sourceQuote: null, status: "draft" };
  render(<QuestionForm question={question} onSave={async () => ({ error: "Question not found." })} onCancel={() => {}} />);
  expect(screen.getByRole("radio", { name: "C is correct" })).toBeChecked();
  await userEvent.type(screen.getByLabelText("Question"), "er");
  await userEvent.click(screen.getByRole("button", { name: "Save question" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Question not found.");
  expect(screen.getByLabelText("Question")).toHaveValue("Older");
});
