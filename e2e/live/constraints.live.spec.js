import { test, expect } from "@playwright/test";
import { CONSTRAINTS } from "../../src/lib/constraints.js";
import {
  GENERATED_RGB_IMAGE,
  getConstraintFixture,
  getExpectedConstraintRequest,
} from "../fixtures/constraints.js";
import { SHARED_SOURCE_TEXT } from "../fixtures/sharedText.js";
import { LabPage } from "../support/LabPage.js";
import { assertLiveResult } from "./support/oracles.js";
import { writeRgbGridFixture } from "./support/syntheticImage.js";

const API_BASE = "https://api.appliedpoetics.org/v1";
let generatedImage;
let sharedPage;

test.describe("Live API constraint coverage", () => {
  test.beforeAll(async ({ browser }) => {
    sharedPage = await browser.newPage();
    const warmupLab = new LabPage(sharedPage);
    await warmupLab.goto();
    await warmupLab.openPalette();
    await warmupLab.closePalette();
    generatedImage = writeRgbGridFixture("test-results/live/fixtures");
    expect(generatedImage.dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  test.afterAll(async () => {
    await sharedPage?.close();
  });

  for (const constraint of CONSTRAINTS) {
    test(`${constraint.id} returns and displays a validated live result`, async ({}, testInfo) => {
      const page = sharedPage;
      const fixture = getConstraintFixture(constraint.id);
      const url = `${API_BASE}/${fixture.endpoint}`;
      const params = { ...fixture.params };
      const expectedRequest = getExpectedConstraintRequest(fixture);

      if (constraint.id === "color-field") {
        expect(params.image).toBe(GENERATED_RGB_IMAGE);
        params.image = generatedImage.dataUrl;
        expectedRequest.image = generatedImage.dataUrl;
      }

      testInfo.annotations.push(
        { type: "constraint-id", description: constraint.id },
        { type: "endpoint", description: fixture.endpoint },
        { type: "oracle", description: fixture.live.oracle }
      );

      const lab = new LabPage(page);
      await lab.goto();
      await lab.setText(SHARED_SOURCE_TEXT);

      const responsePromise = page.waitForResponse(
        (response) => response.url() === url && response.request().method() === "POST",
        { timeout: 120000 }
      );
      responsePromise.catch(() => {});
      const toastAssertion = expect(lab.toast).toContainText(
        `${constraint.name} applied`,
        { timeout: 120000 }
      );
      toastAssertion.catch(() => {});
      await lab.runConstraint(constraint, params);
      const response = await responsePromise;
      const payload = await response.json();

      expect(response.status(), `${constraint.id} API status`).toBe(200);
      expect(payload, `${constraint.id} API response`).toHaveProperty("result");
      expect(response.request().postDataJSON()).toEqual(expectedRequest);

      const result = payload.result;
      expect(typeof result, `${constraint.id} result type`).toBe("string");
      testInfo.annotations.push({ type: "result-length", description: String(result.length) });

      await toastAssertion;
      await lab.expectText(result.replace(/\r\n?/g, "\n"));
      await lab.expectLogEntry(constraint.name);
      assertLiveResult(fixture, result);
    });
  }
});
