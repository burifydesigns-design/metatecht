import { expect, test } from "@playwright/test";

test("public homepage is available", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Metatecht/);
});

test("public information pages render", async ({ page }) => {
  for (const path of ["/about", "/contact", "/pricing", "/privacy", "/terms"]) {
    const response = await page.goto(path);
    expect(response?.status(), `${path} should return HTTP 200`).toBe(200);
  }
});

test("protected workspace fails closed when Supabase is not configured", async ({ page }) => {
  const response = await page.goto("/app");
  expect(response?.status()).toBe(503);
  await expect(page.getByText(/Authentication service is not configured/i)).toBeVisible();
});
