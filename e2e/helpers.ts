import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";

process.loadEnvFile(".env.local");

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

export function newEmail(): string {
  return `e2e+${Math.random().toString(36).slice(2, 10)}@test.dev`;
}

export async function getOtp(email: string): Promise<{ otp: string; hashedToken: string }> {
  await admin.auth.admin.createUser({ email, email_confirm: true }); // "already registered" ignored
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  return { otp: data.properties.email_otp, hashedToken: data.properties.hashed_token };
}

export async function signIn(page: Page, email: string = newEmail()): Promise<string> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send sign-in email" }).click();
  await page.getByLabel("6-digit code").waitFor();
  const { otp } = await getOtp(email);
  await page.getByLabel("6-digit code").fill(otp);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard$/);
  return email;
}
