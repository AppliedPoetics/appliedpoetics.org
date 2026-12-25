import { readFileSync } from "node:fs";
import { CONSTRAINTS } from "../../../src/lib/constraints.js";

const report = JSON.parse(readFileSync("test-results/live/coverage.json", "utf8"));
const records = report.constraints || [];
const expectedIds = CONSTRAINTS.map((constraint) => constraint.id).sort();
const actualIds = records.map((record) => record.id).sort();

if (JSON.stringify(actualIds) !== JSON.stringify(expectedIds)) {
  throw new Error("Live coverage report does not contain exactly one record per catalog constraint");
}

const incomplete = records.filter((record) => record.status !== "passed");
if (incomplete.length > 0) {
  throw new Error(
    `Live constraint coverage incomplete: ${incomplete.map((record) => `${record.id} (${record.status})`).join(", ")}`
  );
}

console.log(`Live coverage verified: ${records.length}/${expectedIds.length} constraints passed`);
