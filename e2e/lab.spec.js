import { test, expect } from "@playwright/test";
import { SHARED_SOURCE_TEXT } from "./fixtures/sharedText.js";
import { LabPage } from "./support/LabPage.js";

test("loads the lab, accepts text, and opens the constraints palette", async ({ page }) => {
  const lab = new LabPage(page);
  await lab.goto();
  await lab.setText(SHARED_SOURCE_TEXT);
  await lab.openPalette();

  await lab.searchConstraints("Lipogram");
  await expect(lab.constraintOption("lipogram")).toHaveCount(1);

  await lab.closePalette();
});
