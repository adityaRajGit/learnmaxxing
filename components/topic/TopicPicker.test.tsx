import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Topic } from "@/lib/content/types";
import { SUBJECT_ICONS } from "@/lib/content/icons";
import { TopicPicker } from "./TopicPicker";

const chemistry: Topic = { id: "1", name: "Chemistry", icon: "flask", general: true };
const poetry: Topic = { id: "2", name: "Poetry", icon: "pen", general: false };
const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());

function Form({ isAdmin = false }) {
  const [topics, setTopics] = useState([chemistry, poetry]);
  const [value, setValue] = useState("");
  return (
    <form onSubmit={onSubmit}>
      <TopicPicker topics={topics} value={value} onChange={(t) => setValue(t?.id ?? "")} onCreated={(t) => setTopics([...topics, t])} isAdmin={isAdmin} />
    </form>
  );
}
function respond(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
beforeEach(() => { onSubmit.mockClear(); });
afterEach(() => vi.unstubAllGlobals());

test("there are 40 icons", () => expect(Object.keys(SUBJECT_ICONS)).toHaveLength(40));

test("groups general and own topics", () => {
  render(<Form />);
  expect(within(screen.getByRole("group", { name: "General" })).getByRole("option")).toHaveTextContent("Chemistry");
  expect(within(screen.getByRole("group", { name: "Yours" })).getByRole("option")).toHaveTextContent("Poetry");
});

test("Enter adds the topic, selects it, and doesn't submit the outer form", async () => {
  const fetchMock = respond(201, { topic: { id: "3", name: "Optics", icon: "atom", general: false } });
  render(<Form />);
  await userEvent.click(screen.getByRole("button", { name: "New topic" }));
  await userEvent.click(screen.getByRole("radio", { name: "Physics" }));
  await userEvent.type(screen.getByLabelText("Topic name"), "Optics{Enter}");
  expect(await screen.findByRole("combobox", { name: "Topic" })).toHaveValue("3");
  expect(screen.queryByLabelText("Topic name")).not.toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(JSON.parse((fetchMock.mock.calls as unknown as [string, RequestInit][])[0][1].body as string)).toEqual({ name: "Optics", icon: "atom", general: false });
});

test("shows the clash message and keeps what was typed", async () => {
  respond(409, { error: "Chemistry already exists — pick it from the list.", field: "name" });
  render(<Form />);
  await userEvent.click(screen.getByRole("button", { name: "New topic" }));
  await userEvent.type(screen.getByLabelText("Topic name"), "chemistry");
  await userEvent.click(screen.getByRole("button", { name: "Add topic" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Chemistry already exists — pick it from the list.");
  expect(screen.getByLabelText("Topic name")).toHaveValue("chemistry");
});

test("a network failure shows a message", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
  render(<Form />);
  await userEvent.click(screen.getByRole("button", { name: "New topic" }));
  await userEvent.type(screen.getByLabelText("Topic name"), "Optics{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not reach the server");
});

test("only admins see the General checkbox", async () => {
  const { unmount } = render(<Form />);
  await userEvent.click(screen.getByRole("button", { name: "New topic" }));
  expect(screen.queryByLabelText("General (visible to everyone)")).not.toBeInTheDocument();
  unmount();
  render(<Form isAdmin />);
  await userEvent.click(screen.getByRole("button", { name: "New topic" }));
  expect(screen.getByLabelText("General (visible to everyone)")).toBeInTheDocument();
});
