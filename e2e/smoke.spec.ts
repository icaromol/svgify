import { expect, test } from "@playwright/test";

test("the page loads", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
});

test("critical elements are present after load", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#converter")).toBeVisible();
  await expect(page.locator("#dropzone")).toBeVisible();
  await expect(page.title()).resolves.toContain("Svgify");
});

test("theme and language controls are present", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".theme-trigger")).toBeVisible();
  await expect(page.locator("#language-select")).toBeVisible();
});
