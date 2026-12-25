import { test, expect } from "@playwright/test";
import { CONSTRAINTS } from "../src/lib/constraints.js";
import {
  CONSTRAINT_FIXTURES,
  GENERATED_RGB_IMAGE,
  getConstraintFixture,
  getExpectedConstraintRequest,
} from "./fixtures/constraints.js";
import { SHARED_SOURCE_TEXT } from "./fixtures/sharedText.js";

test("every catalog constraint has complete mock and live fixtures", () => {
  expect(Object.keys(CONSTRAINT_FIXTURES).sort()).toEqual(
    CONSTRAINTS.map((constraint) => constraint.id).sort()
  );

  for (const constraint of CONSTRAINTS) {
    const fixture = getConstraintFixture(constraint.id);
    const parameterKeys = constraint.params.map((parameter) => parameter.key).sort();

    expect(fixture.id, constraint.id).toBe(constraint.id);
    expect(fixture.endpoint, constraint.id).toBe(
      `${constraint.api.category}/${constraint.api.method}`
    );
    expect(Object.keys(fixture.params).sort(), constraint.id).toEqual(parameterKeys);
    expect(Object.keys(fixture.expectedParams).sort(), constraint.id).toEqual(parameterKeys);
    expect(fixture.mockResult.trim(), constraint.id).not.toBe("");
    expect(fixture.live, constraint.id).toBeDefined();
    expect(fixture.live.oracle, constraint.id).toEqual(expect.any(String));
    expect(fixture.live.oracle.trim(), constraint.id).not.toBe("");
    expect(getExpectedConstraintRequest(fixture), constraint.id).toEqual({
      text: SHARED_SOURCE_TEXT,
      ...fixture.expectedParams,
    });
  }

  expect(CONSTRAINT_FIXTURES["color-field"].params.image).toBe(GENERATED_RGB_IMAGE);
  expect(CONSTRAINT_FIXTURES["color-field"].live.generatedInput).toBe(GENERATED_RGB_IMAGE);
});
