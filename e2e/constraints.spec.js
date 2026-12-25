import { test, expect } from "@playwright/test";
import { CONSTRAINTS } from "../src/lib/constraints.js";
import {
  getConstraintFixture,
  getExpectedConstraintRequest,
} from "./fixtures/constraints.js";
import { SHARED_SOURCE_TEXT } from "./fixtures/sharedText.js";
import { LabPage } from "./support/LabPage.js";
import { mockConstraint } from "./support/mockConstraints.js";

for (const constraint of CONSTRAINTS) {
  test(`${constraint.id} applies through the lab and sends the expected request`, async ({ page }) => {
    const fixture = getConstraintFixture(constraint.id);
    const mocked = await mockConstraint(page, fixture);
    const lab = new LabPage(page);

    await lab.goto();
    await lab.setText(SHARED_SOURCE_TEXT);
    await lab.runConstraint(constraint, fixture.params);

    if (constraint.params.length === 0) {
      await expect(lab.parameterDialog(constraint)).toHaveCount(0);
    }

    await lab.expectToast(`${constraint.name} applied`);
    await lab.expectText(fixture.mockResult);
    await lab.expectLogEntry(constraint.name);

    expect(mocked.unexpectedRequests).toEqual([]);
    expect(mocked.requests).toHaveLength(1);
    expect(mocked.requests[0]).toEqual({
      url: mocked.url,
      method: "POST",
      body: getExpectedConstraintRequest(fixture),
    });
  });
}
