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

for (const id of ["anagram", "lipogram", "markov"]) {
  test(`harness applies ${id} and verifies its request`, async ({ page }) => {
    const constraint = constraintsById.get(id);
    const fixture = getConstraintFixture(id);
    const mocked = await mockConstraint(page, fixture);
    const lab = new LabPage(page);

    await lab.goto();
    await lab.setText(SHARED_SOURCE_TEXT);
    await lab.runConstraint(constraint, fixture.params);

    await lab.expectToast(`${constraint.name} applied`);
    await lab.expectText(fixture.mockResult);
    await lab.expectLogEntry(constraint.name);

    expect(mocked.requests).toHaveLength(1);
    expect(mocked.requests[0]).toEqual({
      method: "POST",
      body: getExpectedConstraintRequest(fixture),
    });
  });
}
