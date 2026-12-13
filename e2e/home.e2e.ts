import { expect, test } from "@playwright/test";

test("home renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "3D Bore" })).toBeVisible();
});

test("shadcn button renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("shadcn-button")).toBeVisible();
  await expect(page.getByTestId("shadcn-button")).toHaveText("Mulai");
});
