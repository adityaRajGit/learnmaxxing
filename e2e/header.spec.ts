import { test, expect } from "@playwright/test";
import { newEmail, signIn } from "./helpers";

test("host signs out from the profile page", async ({ page }) => {
  await signIn(page, newEmail());
  await page.goto("/profile");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("http://localhost:3000/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("header links between host pages and marks the current one", async ({ page }) => {
  await signIn(page, newEmail());
  await page.getByRole("link", { name: "Edit character" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("link", { name: "Edit character" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
});

test("saving the profile updates the header", async ({ page }) => {
  await signIn(page, newEmail());
  await page.goto("/profile");
  await page.getByLabel("Nickname").fill("Riya");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("header").getByText("Riya", { exact: true })).toBeVisible();
});

test("header fits a 360 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page, newEmail());
  for (const path of ["/dashboard", "/profile"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});
