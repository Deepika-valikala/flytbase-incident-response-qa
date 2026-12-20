import fs from "node:fs";
import path from "node:path";

const evidenceDir = path.resolve("qa-agent/evidence");

const inputPath = path.join(
  evidenceDir,
  "playwright-report.json"
);

const outputPath = path.join(
  evidenceDir,
  "defect-report.json"
);

if (!fs.existsSync(inputPath)) {
  throw new Error("Playwright report not found. Run QA tests first.");
}

const rawReport = JSON.parse(
  fs.readFileSync(inputPath, "utf-8")
);

const results: any[] = [];

function cleanText(text: string) {
  return text.replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, "");
}

function extractValue(text: string, key: string) {
  const pattern = new RegExp(
    `\\b${key}:\\s*(?:'([^']*)'|"([^"]*)"|([^,\\n}]+))`
  );

  const match = text.match(pattern);

  return match
    ? (match[1] ?? match[2] ?? match[3]).trim()
    : undefined;
}

function processSuite(suite: any) {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      const result = test.results?.at(-1);

      if (!result) continue;

      const logs = cleanText(
        (result.stdout ?? [])
          .map((entry: any) => entry.text ?? "")
          .join("\n")
      );

      const scenario =
        extractValue(logs, "scenario") ??
        suite.file
          ?.replace("-detection.spec.ts", "")
          .replace(".spec.ts", "") ??
        spec.title;

      const passed = result.status === "passed";

      const bugDetected =
        extractValue(logs, "bugDetected") === "true";

      let expected = extractValue(logs, "expected");
      let actual = extractValue(logs, "actual");

      const expectedParticipants = extractValue(
        logs,
        "expectedParticipants"
      );

      const actualParticipants = extractValue(
        logs,
        "actualParticipants"
      );

      if (expectedParticipants !== undefined) {
        expected = `${expectedParticipants} participant(s)`;
      }

      if (actualParticipants !== undefined) {
        actual = `${actualParticipants} participant(s)`;
      }

      results.push({
        scenario,
        expected: expected ?? "Workflow completes successfully",
        actual:
          actual ??
          (passed
            ? "Test completed successfully"
            : result.errors?.[0]?.message ?? result.status),
        bugDetected,
        classification: bugDetected
  ? "BUG_DETECTED"
  : passed
    ? "HEALTHY"
    : "INCONCLUSIVE",
        testStatus: result.status.toUpperCase(),
        durationMs: result.duration,
        timestamp: result.startTime,
        attachments: result.attachments ?? []
      });
    }
  }

  for (const child of suite.suites ?? []) {
    processSuite(child);
  }
}

for (const suite of rawReport.suites ?? []) {
  processSuite(suite);
}

const report = {
  project: "Live Incident Response - Agentic QA",
  generatedAt: new Date().toISOString(),
  executionStartedAt: rawReport.stats.startTime,
  durationMs: rawReport.stats.duration,

  summary: {
  totalScenarios: results.length,

  passed: results.filter(
    r => r.testStatus === "PASSED"
  ).length,

  failed: results.filter(
    r => ["FAILED", "TIMEDOUT", "INTERRUPTED"]
      .includes(r.testStatus)
  ).length,

  detectedBugs: results.filter(
    r => r.classification === "BUG_DETECTED"
  ).length,

  healthyWorkflows: results.filter(
    r => r.classification === "HEALTHY"
  ).length,

  inconclusive: results.filter(
    r => r.classification === "INCONCLUSIVE"
  ).length
},

  results
};

fs.writeFileSync(
  outputPath,
  JSON.stringify(report, null, 2)
);

console.log("Report generated from actual Playwright results.");
console.log(JSON.stringify(report.summary, null, 2));
console.log(`Saved to: ${outputPath}`);