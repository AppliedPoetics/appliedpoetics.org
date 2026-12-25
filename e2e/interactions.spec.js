import { test, expect } from "@playwright/test";
import { CONSTRAINTS } from "../src/lib/constraints.js";
import {
  getConstraintFixture,
  getExpectedConstraintRequest,
} from "./fixtures/constraints.js";
import { SHARED_SOURCE_TEXT } from "./fixtures/sharedText.js";
import { LabPage } from "./support/LabPage.js";
import { mockConstraint } from "./support/mockConstraints.js";

const constraintsById = new Map(CONSTRAINTS.map((constraint) => [constraint.id, constraint]));
const anagram = constraintsById.get("anagram");
const lipogram = constraintsById.get("lipogram");

test("an API error preserves the document and displays the error", async ({ page }) => {
  const fixture = getConstraintFixture("anagram");
  const mocked = await mockConstraint(page, fixture, {
    status: 500,
    error: "Constraint service unavailable",
  });
  const lab = new LabPage(page);

  await lab.goto();
  await lab.setText(SHARED_SOURCE_TEXT);
  await lab.runConstraint(anagram);

  await lab.expectToast("Error: Constraint service unavailable");
  await lab.expectText(SHARED_SOURCE_TEXT);
  await expect(lab.changesLog).not.toBeVisible();
  expect(mocked.requests).toHaveLength(1);
  expect(mocked.unexpectedRequests).toEqual([]);
});

test("canceling parameters preserves the document and makes no request", async ({ page }) => {
  const fixture = getConstraintFixture("lipogram");
  const mocked = await mockConstraint(page, fixture);
  const lab = new LabPage(page);

  await lab.goto();
  await lab.setText(SHARED_SOURCE_TEXT);
  await lab.openPalette();
  await lab.selectConstraint(lipogram);
  await lab.cancelParameters(lipogram);

  await lab.expectText(SHARED_SOURCE_TEXT);
  await expect(lab.toast).not.toBeVisible();
  expect(mocked.requests).toHaveLength(0);
  expect(mocked.unexpectedRequests).toHaveLength(0);
});

test("a parameterized quick operation replaces only the selected text", async ({ page }) => {
  const fixture = getConstraintFixture("lipogram");
  const mocked = await mockConstraint(page, fixture);
  const lab = new LabPage(page);
  const selectedText = "Put a text to chance";
  const start = SHARED_SOURCE_TEXT.indexOf(selectedText);
  const end = start + selectedText.length;

  await lab.goto();
  await lab.setText(SHARED_SOURCE_TEXT);
  await lab.selectText(start, end);
  await lab.contextConstraint(lipogram.id).click();
  await lab.fillParameters(lipogram, fixture.params);

  await lab.expectToast("Lipogram applied");
  await lab.expectText(
    SHARED_SOURCE_TEXT.slice(0, start) + fixture.mockResult + SHARED_SOURCE_TEXT.slice(end)
  );
  expect(mocked.requests).toHaveLength(1);
  expect(mocked.requests[0].body).toEqual({
    ...getExpectedConstraintRequest(fixture),
    text: selectedText,
  });
});

test("Ctrl+K and Cmd+K open the constraints palette", async ({ page }) => {
  const lab = new LabPage(page);
  await lab.goto();

  await page.keyboard.press("Control+k");
  await expect(lab.palette).toBeVisible();
  await expect(lab.search).toBeFocused();
  await lab.closePalette();

  await page.keyboard.press("Meta+k");
  await expect(lab.palette).toBeVisible();
  await expect(lab.search).toBeFocused();
  await lab.closePalette();
});

test("an unknown search displays the empty state and no constraint rows", async ({ page }) => {
  const lab = new LabPage(page);
  await lab.goto();
  await lab.openPalette();
  await lab.searchConstraints("constraint-that-does-not-exist");

  await expect(page.getByText("No constraint by that name — yet.", { exact: true })).toBeVisible();
  await expect(page.locator(".ws-pal__row")).toHaveCount(0);
  await lab.closePalette();
});

test("Changes log undo and redo restore the expected document states", async ({ page }) => {
  const fixture = getConstraintFixture("anagram");
  const mocked = await mockConstraint(page, fixture);
  const lab = new LabPage(page);

  await lab.goto();
  await lab.setText(SHARED_SOURCE_TEXT);
  await lab.runConstraint(anagram);
  await lab.expectText(fixture.mockResult);

  await lab.undoLatest();
  await lab.expectText(SHARED_SOURCE_TEXT);
  await lab.redoLatest();
  await lab.expectText(fixture.mockResult);
  expect(mocked.requests).toHaveLength(1);
});

test("repeated constraints use the latest document and retain separate log entries", async ({ page }) => {
  const fixture = getConstraintFixture("anagram");
  const results = ["First transformation", "Second transformation"];
  const mocked = await mockConstraint(page, fixture, { results });
  const lab = new LabPage(page);

  await lab.goto();
  await lab.setText(SHARED_SOURCE_TEXT);
  await lab.runConstraint(anagram);
  await lab.expectText(results[0]);
  await lab.runConstraint(anagram);
  await lab.expectText(results[1]);

  await lab.expectLogEntry(anagram.name, 2);
  expect(mocked.requests).toHaveLength(2);
  expect(mocked.requests[0].body.text).toBe(SHARED_SOURCE_TEXT);
  expect(mocked.requests[1].body.text).toBe(results[0]);
});

test.describe("mobile interactions", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  test("a constraint can be applied at a phone viewport", async ({ page }) => {
    const fixture = getConstraintFixture("anagram");
    const mocked = await mockConstraint(page, fixture);
    const lab = new LabPage(page);

    await lab.goto();
    await lab.setText(SHARED_SOURCE_TEXT);
    await lab.runConstraint(anagram);

    await lab.expectToast("Anagram applied");
    await lab.expectText(fixture.mockResult);
    await lab.expectLogEntry(anagram.name);
    expect(mocked.requests).toHaveLength(1);
  });
});
