import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { detectChange } from "./detection.js";
import { runFixture } from "./fixture-runner.js";
import { fixtures } from "./fixtures.js";
import { checkImpact } from "./impact.js";
import { packageFixtures } from "./package-fixtures.js";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));

function execute(binary, args, cwd = root) {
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

export function operationLine(source, kind) {
  const lines = source.split("\n");
  const first =
    kind === "lodash"
      ? lines.findIndex((line) => line.includes("function baseUnset("))
      : 0;
  const marker =
    kind === "assignment"
      ? /current\[segments\.at\(-1\)\]\s*=/
      : /\bdelete\b|Reflect\.deleteProperty\(/;
  const nextFunction =
    kind === "lodash"
      ? lines.findIndex(
          (line, index) => index > first && /^ {4}function \w+\(/.test(line),
        )
      : -1;
  const relative = lines
    .slice(first, nextFunction < 0 ? undefined : nextFunction)
    .findIndex((line) => marker.test(line));
  if (first < 0 || relative < 0)
    throw new Error(`Could not locate ${kind} operation in analyzed source`);
  return first + relative + 1;
}

function analyzeSource({ codeqlBin, searchPath, query, sourceRoot, workDir }) {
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
  return parseSilentSpringSarif(JSON.parse(readFileSync(output, "utf8")));
}

function runtimeCase(fixtureId, pathValue, check) {
  const run = runFixture(fixtureId, pathValue);
  const detection = detectChange(run, check);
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
    throw new Error(
      "Silent Spring or CodeQL setup is missing; see results/silent-spring-expanded.md",
    );
  }
  const codeqlVersion = execute(codeqlBin, ["version"]).split("\n")[0];
  const silentSpringRevision = execute("git", ["rev-parse", "HEAD"], springDir);
  const controlledRoot = path.join(root, "test/fixtures");
  const controlledReports = analyzeSource({
    codeqlBin,
    searchPath,
    query,
    sourceRoot: controlledRoot,
    workDir: path.join(workDir, "controlled"),
  });
  const packageReports = {};
  const packageSources = {};
  for (const alias of [
    ...new Set(
      Object.values(packageFixtures).map((fixture) => fixture.packageAlias),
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
    const line = operationLine(
      source,
      fixtureId === "assignment-positive" ? "assignment" : "deletion",
    );
    const pathValue =
      specification.focusedPath ?? `__proto__.${specification.target}`;
    const reports = controlledReports.filter((report) => report.file === file);
    cases.push({
      category: "controlled",
      fixtureId,
      source: file,
      operationLine: line,
      silentSpring: {
        status: "completed",
        fileReports: reports.length,
        operationFinding: reports.some((report) => report.line === line),
        sinkModel:
          fixtureId === "assignment-positive"
            ? "assignment"
            : "deletion-outside-assignment-model",
      },
      runtime: runtimeCase(
        fixtureId,
        pathValue,
        fixtureId === "assignment-positive" ? "addition" : "deletion",
      ),
    });
  }
  for (const [fixtureId, specification] of Object.entries(packageFixtures)) {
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
  return {
    command: "npm run evaluate:silent-spring",
    codeqlVersion,
    silentSpringRevision,
    query: "PrototypePollutingAnyFuncArgIsSource.ql",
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
