import { vi } from "vitest";
vi.mock("next/navigation", () => ({ redirect: (p: string) => { throw new Error(`REDIRECT:${p}`); }, notFound: () => { throw new Error("NOT_FOUND"); } }));
const getUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
import { parseAdminEmails, isAdminEmail, isHostUser, requireHost } from "./roles";

test("parseAdminEmails trims, lowercases, drops empties", () => {
  expect(parseAdminEmails(" A@x.com , b@Y.com,,")).toEqual(new Set(["a@x.com", "b@y.com"]));
  expect(parseAdminEmails(undefined).size).toBe(0);
});
test("isAdminEmail ignores case and spaces", () => {
  expect(isAdminEmail(" ME@X.com ", "me@x.com")).toBe(true);
  expect(isAdminEmail("other@x.com", "me@x.com")).toBe(false);
  expect(isAdminEmail(null, "me@x.com")).toBe(false);
});
test("isHostUser", () => {
  expect(isHostUser(null)).toBe(false);
  expect(isHostUser({ is_anonymous: true })).toBe(false);
  expect(isHostUser({ is_anonymous: false })).toBe(true);
});
test("requireHost redirects anonymous users to /login", async () => {
  getUser.mockResolvedValueOnce({ data: { user: { id: "g", is_anonymous: true } } });
  await expect(requireHost()).rejects.toThrow("REDIRECT:/login");
});
test("requireHost returns a signed-in host", async () => {
  getUser.mockResolvedValueOnce({ data: { user: { id: "h", is_anonymous: false, email: "h@x.com" } } });
  await expect(requireHost()).resolves.toMatchObject({ id: "h" });
});
