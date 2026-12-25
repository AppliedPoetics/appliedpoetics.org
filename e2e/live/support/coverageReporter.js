import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CONSTRAINTS } from "../../../src/lib/constraints.js";

export default class LiveCoverageReporter {
  constructor() {
    this.records = new Map();
  }

  onTestEnd(test, result) {
    const annotation = (type) => test.annotations.find((item) => item.type === type)?.description;
    const id = annotation("constraint-id") || test.title.split(" ")[0];
    this.records.set(id, {
      id,
      endpoint: annotation("endpoint"),
      oracle: annotation("oracle"),
      resultLength: Number(annotation("result-length") || 0),
      status: result.status,
      retry: result.retry,
      durationMs: result.duration,
      error: result.error?.message,
    });
    this.writeCoverage();
  }

  onEnd() {
    this.writeCoverage();
  }

  writeCoverage() {
    const records = CONSTRAINTS.map((constraint) => {
      return this.records.get(constraint.id) || {
        id: constraint.id,
        endpoint: `${constraint.api.category}/${constraint.api.method}`,
        status: "missing",
        resultLength: 0,
      };
    });
    const summary = {
      generatedAt: new Date().toISOString(),
      total: records.length,
      passed: records.filter((record) => record.status === "passed").length,
      failed: records.filter((record) => !["passed", "skipped", "missing"].includes(record.status)).length,
      skipped: records.filter((record) => record.status === "skipped").length,
      missing: records.filter((record) => record.status === "missing").length,
    };
    const outputDirectory = path.resolve("test-results/live");
    mkdirSync(outputDirectory, { recursive: true });
    writeFileSync(
      path.join(outputDirectory, "coverage.json"),
      JSON.stringify({ summary, constraints: records }, null, 2)
    );

    const rows = records.map((record) =>
      `| ${record.id} | ${record.endpoint} | ${record.status} | ${record.resultLength} | ${record.oracle || "—"} |`
    );
    writeFileSync(
      path.join(outputDirectory, "coverage.md"),
      [
        "# Live constraint coverage",
        "",
        `Generated: ${summary.generatedAt}`,
        "",
        `Total: ${summary.total} · Passed: ${summary.passed} · Failed: ${summary.failed} · Skipped: ${summary.skipped} · Missing: ${summary.missing}`,
        "",
        "| Constraint | Endpoint | Status | Result length | Oracle |",
        "| --- | --- | --- | ---: | --- |",
        ...rows,
        "",
      ].join("\n")
    );
  }
}
