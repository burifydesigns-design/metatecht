import { expect, test } from "@playwright/test";

test.describe("anonymous access boundaries", () => {
  test("admin dashboard redirects anonymous visitors to sign-in", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  test("admin MFA enrollment does not disclose the setup page to anonymous visitors", async ({ page }) => {
    await page.goto("/admin-mfa");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin-mfa/);
  });

  test("workspace support requests require authentication", async ({ page }) => {
    await page.goto("/app/support");
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fsupport/);
  });

  test("registration is either open with a form or explicitly paused", async ({ page }) => {
    await page.goto("/register");
    const registrationForm = page.getByRole("button", { name: /create account|sign up|register/i });
    const pausedMessage = page.getByRole("heading", { name: /new registrations are temporarily closed/i });
    await expect(registrationForm.or(pausedMessage)).toBeVisible();
  });
});
