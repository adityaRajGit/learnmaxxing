import { test, expect } from "@playwright/test";
import { newEmail, getOtp, signIn } from "./helpers";

test("code sign-in lands on dashboard", async ({ page }) => {
  const email = await signIn(page, newEmail());
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
});
test("wrong code shows the error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(newEmail());
  await page.getByRole("button", { name: "Send sign-in email" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That code is wrong or expired. Request a new one.")).toBeVisible();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
});
test("magic link works in a fresh browser context", async ({ browser }) => {
  const email = newEmail();
  const { hashedToken } = await getOtp(email);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`/auth/confirm?token_hash=${hashedToken}&type=email&next=/dashboard`);
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
});
test("confirm route ignores external next", async ({ page }) => {
  const { hashedToken } = await getOtp(newEmail());
  await page.goto(`/auth/confirm?token_hash=${hashedToken}&type=email&next=https://evil.example`);
  await expect(page).toHaveURL(/\/dashboard$/);
});
test("signed-out visitor is sent to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});
test("sign out returns to landing and locks the dashboard", async ({ page }) => {
  await signIn(page, newEmail());
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("http://localhost:3000/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});
