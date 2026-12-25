import { test, expect } from "@playwright/test";

const transcriptionUrl = "https://vosk.appliedpoetics.org/v1/transcriptions";

test("reviews a WAV transcript and inserts it at the captured cursor", async ({ page }) => {
  await page.route(transcriptionUrl, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ text: "heard from the recording", words: [] }),
    });
  });
  await page.goto("/lab");
  const editor = page.getByPlaceholder("Start writing...");
  await editor.fill("hello world");
  await editor.evaluate((element) => element.setSelectionRange(5, 5));

  await page.getByRole("button", { name: "Voice", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Voice input" })).toBeVisible();
  await page.getByRole("tab", { name: /upload wav/i }).click();
  await page.getByLabel("Choose a WAV file").setInputFiles({
    name: "speech.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from("RIFF test WAV"),
  });
  await page.getByRole("button", { name: "Transcribe", exact: true }).click();

  const review = page.getByLabel("Transcript", { exact: true });
  await expect(review).toBeVisible();
  await expect(editor).toHaveValue("hello world");
  await review.fill("from audio");
  await page.getByRole("button", { name: "Insert at cursor", exact: true }).click();

  await expect(editor).toHaveValue("hello from audio world");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("keeps the voice panel usable at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/lab");
  const toolbarFits = await page.locator(".ws-top").evaluate((element) => element.scrollWidth <= element.clientWidth + 1);
  expect(toolbarFits).toBe(true);
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "Voice", exact: true }).click();

  const panel = page.getByRole("dialog", { name: "Voice input" });
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await page.getByRole("tab", { name: /upload wav/i }).click();
  await expect(page.getByRole("button", { name: /drop a wav here/i })).toBeVisible();
});
