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
import { packageFixtures } from "../fixtures/lodash-catalog.js";
import { fixtures } from "../fixtures/catalog.js";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../../", import.meta.url));

function execute(binary, args, timeout = 120_000) {
  const result = spawnSync(binary, args, {
    cwd: root,
    encoding: "utf8",
    timeout,
    maxBuffer: 20 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    const detail = result.error?.message ?? result.stderr.trim();
    throw new Error(
      `CodeQL command failed (${args.slice(0, 2).join(" ")}): ${detail}`,
    );
  }
  return result.stdout.trim();
}

export function parseCandidateSarif(sarif) {
  if (!Array.isArray(sarif?.runs))
    throw new Error("CodeQL returned invalid SARIF: missing runs");
  return sarif.runs.flatMap((run) =>
    (run.results ?? []).map((result) => {
      const match = /function '([^']+)'/.exec(result.message?.text ?? "");
      const location = result.locations?.[0]?.physicalLocation;
      if (
        !match ||
        !location?.artifactLocation?.uri ||
        !location.region?.startLine
      ) {
        throw new Error(
          "CodeQL candidate is missing a function name or source location",
        );
      }
      return {
        functionName: match[1],
        file: location.artifactLocation.uri,
        line: location.region.startLine,
      };
    }),
  );
}

export function analyzeDeletionSource(source, workDir) {
  const codeqlBin =
    process.env.CODEQL_BIN ?? path.join(root, ".work/codeql/codeql");
  const searchPath =
    process.env.CODEQL_SEARCH_PATH ??
    path.join(root, ".work/silent-spring/codeql/ql");
  if (!existsSync(codeqlBin) || !existsSync(searchPath)) {
    throw new Error(
      "CodeQL CLI or JavaScript libraries are missing; see README setup",
    );
  }
  mkdirSync(workDir, { recursive: true });
  const database = path.join(workDir, "database");
  const output = path.join(workDir, "candidates.sarif");
  const query = path.join(root, "codeql/DeletionCandidate.ql");
  execute(
    codeqlBin,
    [
      "database",
      "create",
      database,
      "--language=javascript",
      `--source-root=${source}`,
      "--overwrite",
      "--threads=2",
      "--ram=4096",
    ],
    300_000,
  );
  execute(
    codeqlBin,
    [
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
    ],
    300_000,
  );
  return {
    codeqlVersion: execute(codeqlBin, ["version"]).split("\n")[0],
    sarif: JSON.parse(readFileSync(output, "utf8")),
  };
}

export function findLodashCandidates(options = {}) {
  const packageAlias = options.packageAlias ?? "lodash-41721";
  const knownFixture = Object.values(packageFixtures).find(
    (fixture) => fixture.packageAlias === packageAlias,
  );
  if (!knownFixture)
    throw new Error(`Unsupported Lodash package alias: ${packageAlias}`);
  const codeqlBin =
    options.codeqlBin ??
    process.env.CODEQL_BIN ??
    path.join(root, ".work/codeql/codeql");
  const searchPath =
    options.searchPath ??
    process.env.CODEQL_SEARCH_PATH ??
    path.join(root, ".work/silent-spring/codeql/ql");
  const workDir =
    options.workDir ?? path.join(root, `.work/discovery/${packageAlias}`);
  if (!existsSync(codeqlBin))
    throw new Error(`CodeQL CLI not found at ${codeqlBin}; see README setup`);
  if (!existsSync(searchPath))
    throw new Error(
      `CodeQL JavaScript libraries not found at ${searchPath}; see README setup`,
    );

  const version = require(`${packageAlias}/package.json`).version;
  if (version !== knownFixture.packageVersion)
    throw new Error(
      `Expected lodash ${knownFixture.packageVersion}, found ${version}`,
    );
  const packageSource = require.resolve(packageAlias);
  const source = path.join(workDir, "source");
  const database = path.join(workDir, "database");
  const output = path.join(workDir, "candidates.sarif");
  const query = path.join(root, "codeql/DeletionCandidate.ql");
  mkdirSync(source, { recursive: true });
  copyFileSync(packageSource, path.join(source, "lodash.js"));
  const sourceSha256 = createHash("sha256")
    .update(readFileSync(packageSource))
    .digest("hex");
  const codeqlVersion = execute(codeqlBin, ["version"]).split("\n")[0];
  execute(codeqlBin, [
    "database",
    "create",
    database,
    "--language=javascript",
    `--source-root=${source}`,
    "--overwrite",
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
  ]);
  const candidates = parseCandidateSarif(
    JSON.parse(readFileSync(output, "utf8")),
  );
  return {
    codeqlVersion,
    packageAlias,
    packageVersion: version,
    sourceSha256,
    candidates,
  };
}

export function findControlledCandidates(options = {}) {
  const codeqlBin =
    options.codeqlBin ??
    process.env.CODEQL_BIN ??
    path.join(root, ".work/codeql/codeql");
  const searchPath =
    options.searchPath ??
    process.env.CODEQL_SEARCH_PATH ??
    path.join(root, ".work/silent-spring/codeql/ql");
  const workDir =
    options.workDir ?? path.join(root, ".work/discovery/controlled");
  const source = path.join(workDir, "source");
  if (!existsSync(codeqlBin))
    throw new Error(`CodeQL CLI not found at ${codeqlBin}; see README setup`);
  if (!existsSync(searchPath))
    throw new Error(
      `CodeQL JavaScript libraries not found at ${searchPath}; see README setup`,
    );
  rmSync(source, { recursive: true, force: true });
  mkdirSync(source, { recursive: true });
  for (const [fixtureId, fixture] of Object.entries(fixtures)) {
    copyFileSync(
      fileURLToPath(new URL(fixture.module, import.meta.url)),
      path.join(source, `${fixtureId}.js`),
    );
  }
  const database = path.join(workDir, "database");
  const output = path.join(workDir, "candidates.sarif");
  const query = path.join(root, "codeql/DeletionCandidate.ql");
  const codeqlVersion = execute(codeqlBin, ["version"]).split("\n")[0];
  execute(codeqlBin, [
    "database",
    "create",
    database,
    "--language=javascript",
    `--source-root=${source}`,
    "--overwrite",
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
  ]);
  return {
    codeqlVersion,
    query: "codeql/DeletionCandidate.ql",
    sourceSha256: Object.fromEntries(
      Object.keys(fixtures).map((fixtureId) => [
        fixtureId,
        createHash("sha256")
          .update(
            readFileSync(
              fileURLToPath(
                new URL(fixtures[fixtureId].module, import.meta.url),
              ),
            ),
          )
          .digest("hex"),
      ]),
    ),
    candidates: parseCandidateSarif(JSON.parse(readFileSync(output, "utf8"))),
  };
}
