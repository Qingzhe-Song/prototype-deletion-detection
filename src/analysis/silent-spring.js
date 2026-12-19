import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { detectChange } from "../detector/detection.js";
import { GUIDED_FIXTURE_IDS } from "./discovery.js";
import { runFixture } from "../fixtures/runner.js";
import { assignmentControl, fixtures } from "../fixtures/catalog.js";
import { checkImpact } from "../detector/impact.js";
import { operationLine } from "./operation-location.js";
import { packageFixtures } from "../fixtures/lodash-catalog.js";

export { operationLine } from "./operation-location.js";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../../", import.meta.url));

function execute(binary, args, cwd = root) {
  // Bound both CLI runtime and captured output for each subprocess.
  const result = spawnSync(binary, args, {
    cwd,
    encoding: "utf8",
    timeout: 300_000,
    maxBuffer: 20 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(
      `Silent Spring setup or analysis failed (${args.slice(0, 2).join(" ")}): ${result.error?.message ?? result.stderr.trim()}`,
    );
  }
  return result.stdout.trim();
}

export function parseSilentSpringSarif(sarif) {
  if (!Array.isArray(sarif?.runs))
    throw new Error("Silent Spring returned invalid SARIF");
  // Retain the primary report location for matching an operation in the source.
  return sarif.runs.flatMap((run) =>
    (run.results ?? []).map((result) => {
      const location = result.locations?.[0]?.physicalLocation;
      if (!location?.artifactLocation?.uri || !location.region?.startLine) {
        throw new Error("Silent Spring result lacks a source location");
      }
      return {
        file: location.artifactLocation.uri,
        line: location.region.startLine,
        message: result.message?.text ?? "",
      };
    }),
  );
}

function analyzeSource({ codeqlBin, searchPath, query, sourceRoot, workDir }) {
  // Keep each source set’s database and report in its own directory.
  const database = path.join(workDir, "database");
  const output = path.join(workDir, "silent-spring.sarif");
  mkdirSync(workDir, { recursive: true });
  execute(codeqlBin, [
    "database",
    "create",
    database,
    "--language=javascript",
    `--source-root=${sourceRoot}`,
    "--overwrite",
    "--quiet",
  ]);
  execute(codeqlBin, [
    "database",
    "analyze",
    database,
    query,
    `--search-path=${searchPath}`,
    "--format=sarif-latest",
    `--output=${output}`,
    "--threads=2",
    "--ram=4096",
    "--rerun",
    "--quiet",
  ]);
  // Normalize SARIF once so the comparison can work with file and line fields.
  return parseSilentSpringSarif(JSON.parse(readFileSync(output, "utf8")));
}

function runtimeCase(fixtureId, pathValue, check) {
  const run = runFixture(fixtureId, pathValue);
  const detection = detectChange(run, check);
  // Record runtime observations independently of the static analysis.
  const impact = checkImpact(run, detection);
  return {
    check,
    finding: detection.finding,
    expectedDeletion: impact.expectedDeletion,
    observedDeletion: impact.observedDeletion,
    expectedBaselineDecision: impact.expectedBaselineDecision,
    observedBaselineDecision: impact.observedBaselineDecision,
    expectedDecision: impact.expectedDecision,
    observedDecision: impact.observedDecision,
    securityEffect: impact.securityEffect,
    expectationsMet: impact.expectationsMet,
  };
}

export function compareWithSilentSpring(options = {}) {
  const codeqlBin =
    options.codeqlBin ??
    process.env.CODEQL_BIN ??
    path.join(root, ".work/codeql/codeql");
  const springDir = options.springDir ?? path.join(root, ".work/silent-spring");
  const searchPath =
    options.searchPath ??
    process.env.CODEQL_SEARCH_PATH ??
    path.join(springDir, "codeql/ql");
  const query = path.join(
    springDir,
    "codeql/js-queries/PrototypePollutingAnyFuncArgIsSource.ql",
  );
  const workDir =
    options.workDir ?? path.join(root, ".work/silent-spring-expanded");
  if (!existsSync(codeqlBin) || !existsSync(query) || !existsSync(searchPath)) {
    throw new Error("Silent Spring or CodeQL setup is missing; see README.md");
  }
  // Pin the report to both the actual CLI version and the checked-out query revision.
  const codeqlVersion = execute(codeqlBin, ["version"]).split("\n")[0];
  const silentSpringRevision = execute("git", ["rev-parse", "HEAD"], springDir);
  const controlledRoot = path.join(workDir, "controlled/source");
  rmSync(controlledRoot, { recursive: true, force: true });
  mkdirSync(controlledRoot, { recursive: true });
  // Include the assignment control in the same static-analysis run as the synthetic cases.
  for (const [fixtureId, fixture] of Object.entries({
    ...fixtures,
    ...assignmentControl,
  })) {
    copyFileSync(
      fileURLToPath(new URL(fixture.module, import.meta.url)),
      path.join(controlledRoot, `${fixtureId}.js`),
    );
  }
  const controlledReports = analyzeSource({
    codeqlBin,
    searchPath,
    query,
    sourceRoot: controlledRoot,
    workDir: path.join(workDir, "controlled"),
  });
  // Analyze each package version once and reuse its results across cases.
  const packageReports = {};
  const packageSources = {};
  for (const alias of [
    ...new Set(
      GUIDED_FIXTURE_IDS.map(
        (fixtureId) => packageFixtures[fixtureId].packageAlias,
      ),
    ),
  ]) {
    const source = require.resolve(alias);
    const stagedRoot = path.join(workDir, alias, "source");
    mkdirSync(stagedRoot, { recursive: true });
    copyFileSync(source, path.join(stagedRoot, "lodash.js"));
    packageSources[alias] = readFileSync(source, "utf8");
    packageReports[alias] = analyzeSource({
      codeqlBin,
      searchPath,
      query,
      sourceRoot: stagedRoot,
      workDir: path.join(workDir, alias),
    });
  }
  const cases = [];
  for (const [fixtureId, specification] of Object.entries(fixtures)) {
    const file = `${fixtureId}.js`;
    const source = readFileSync(path.join(controlledRoot, file), "utf8");
    const line = operationLine(source, "deletion");
    const pathValue =
      specification.focusedPath ?? `__proto__.${specification.target}`;
    // Count file-level findings and track whether any match the tested line.
    const reports = controlledReports.filter((report) => report.file === file);
    cases.push({
      category: "controlled",
      fixtureId,
      style: specification.style,
      source: file,
      operationLine: line,
      silentSpring: {
        status: "completed",
        fileReports: reports.length,
        operationFinding: reports.some((report) => report.line === line),
        sinkModel: "deletion-outside-assignment-model",
      },
      runtime: runtimeCase(fixtureId, pathValue, "deletion"),
    });
  }
  for (const fixtureId of GUIDED_FIXTURE_IDS) {
    const specification = packageFixtures[fixtureId];
    const alias = specification.packageAlias;
    const line = operationLine(packageSources[alias], "lodash");
    cases.push({
      category: "lodash",
      fixtureId,
      packageVersion: specification.packageVersion,
      publicFunction: specification.functionName ?? "unset",
      source: `${alias}/lodash.js`,
      operationLine: line,
      silentSpring: {
        status: "completed",
        fileReports: packageReports[alias].length,
        operationFinding: packageReports[alias].some(
          (report) => report.file === "lodash.js" && report.line === line,
        ),
        sinkModel: "deletion-outside-assignment-model",
      },
      runtime: runtimeCase(fixtureId, specification.focusedPath, "deletion"),
    });
  }
  // Keep the assignment control outside the deletion case totals.
  const assignmentFixtureId = Object.keys(assignmentControl)[0];
  const assignmentSource = `${assignmentFixtureId}.js`;
  const assignmentLine = operationLine(
    readFileSync(path.join(controlledRoot, assignmentSource), "utf8"),
    "assignment",
  );
  const assignmentReports = controlledReports.filter(
    (report) => report.file === assignmentSource,
  );
  const assignmentPositiveControl = {
    fixtureId: assignmentFixtureId,
    source: assignmentSource,
    operationLine: assignmentLine,
    sourceReports: assignmentReports.length,
    operationFinding: assignmentReports.some(
      (report) => report.line === assignmentLine,
    ),
    runtime: runtimeCase(assignmentFixtureId, "__proto__.probe", "addition"),
  };
  return {
    command: "npm run evaluate:silent-spring",
    codeqlVersion,
    silentSpringRevision,
    query: "PrototypePollutingAnyFuncArgIsSource.ql",
    assignmentPositiveControl,
    summary: {
      cases: cases.length,
      operationFindings: cases.filter(
        (item) => item.silentSpring.operationFinding,
      ).length,
      completedWithoutOperationFinding: cases.filter(
        (item) => !item.silentSpring.operationFinding,
      ).length,
      outsideAssignmentSinkModel: cases.filter(
        (item) => item.silentSpring.sinkModel !== "assignment",
      ).length,
      setupFailures: 0,
      runtimeConfirmedDeletions: cases.filter(
        (item) => item.runtime.observedDeletion,
      ).length,
      runtimeSecurityEffects: cases.filter(
        (item) => item.runtime.securityEffect,
      ).length,
    },
    controlledReports,
    // Fingerprint the source so a later run can verify which snapshot was analyzed.
    controlledSourceSha256: Object.fromEntries(
      Object.keys(fixtures).map((fixtureId) => [
        fixtureId,
        createHash("sha256")
          .update(readFileSync(path.join(controlledRoot, `${fixtureId}.js`)))
          .digest("hex"),
      ]),
    ),
    packageReports,
    packageReportCounts: Object.fromEntries(
      Object.entries(packageReports).map(([alias, reports]) => [
        alias,
        reports.length,
      ]),
    ),
    packageSourceSha256: Object.fromEntries(
      Object.entries(packageSources).map(([alias, source]) => [
        alias,
        createHash("sha256").update(source).digest("hex"),
      ]),
    ),
    cases,
  };
}
