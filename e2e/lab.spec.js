import { test, expect } from "@playwright/test";

test("loads the lab, accepts text, and opens the constraints palette", async ({ page }) => {
  await page.goto("/lab");

  const editor = page.getByPlaceholder("Start writing...");
  await expect(editor).toBeVisible();

  const sourceText = "Put a text to chance, and read what changes.";
  await editor.fill(sourceText);
  await expect(editor).toHaveValue(sourceText);

  await page.getByRole("button", { name: /constraints/i }).click();

  const search = page.getByPlaceholder(/search constraints/i);
  await expect(search).toBeVisible();
  await expect(search).toBeFocused();
  await search.fill("Lipogram");
  await expect(page.locator(".ws-pal__row")).toHaveCount(1);

  await page.keyboard.press("Escape");
  await expect(search).not.toBeVisible();
});
