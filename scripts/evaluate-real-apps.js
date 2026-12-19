import assert from "node:assert/strict";
import { execFile, execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { guideRealAppDeletions } from "../src/analysis/real-app-deletions.js";
import { comparePrototype, detectChange } from "../src/detector/detection.js";

const exec = promisify(execFile);
const workspace = fileURLToPath(
  new URL("../.work/real-apps/", import.meta.url),
);
const probe = fileURLToPath(new URL("./real-app-probe.cjs", import.meta.url));
const node14 = join(workspace, "node14/bin/node");
const mongoBin = join(
  workspace,
  "meteor273/packages/meteor-tool/2.7.3/mt-os.linux.x86_64/dev_bundle/mongodb/bin",
);

const httpPhases = [
  "before-request-dispatch",
  "after-request-dispatch",
  "before-response-headers",
  "before-response-end",
  "response-finished",
];
const hexoPhases = [
  "before-source-processing",
  "after-source-processing",
  "before-page-render",
  "after-page-render",
  "output-route-updated",
];
const hackathonPages = [
  ["/", "<h1>Hackathon Starter</h1>"],
  ["/login", "<h3>Sign in</h3>"],
  ["/signup", "<h3>Sign up</h3>"],
  ["/contact", "<h3>Contact Form</h3>"],
];
const rocketEndpoints = [
  ["/api/info", "version"],
  ["/api/v1/settings.public", "settings"],
  ["/api/v1/settings.oauth", "services"],
  ["/api/v1/service.configurations", "configurations"],
];
const hexoPages = ["index.html", "about.html", "guide.html", "contact.html"];

async function freePort() {
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  server.close();
  await once(server, "close");
  return port;
}

async function retryConnection(action, isRetryable, signal) {
  for (;;) {
    signal.throwIfAborted();
    try {
      return await action();
    } catch (error) {
      if (!isRetryable(error)) throw error;
    }
    await delay(200, undefined, { signal });
  }
}

function launch(command, args, options) {
  const child = spawn(command, args, {
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => {
    stdout += chunk;
  });
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  const done = once(child, "close").then(([code]) => ({
    code,
    stdout,
    stderr,
  }));
  return { child, done };
}

function prematureExit(result) {
  throw new Error(
    `Unexpected process exit (${result.code})\n${result.stdout.slice(-6000)}\n${result.stderr.slice(-6000)}`,
  );
}

function removedProperties(before, after) {
  return Object.fromEntries(
    Object.keys(before).map((name) => [
      name,
      comparePrototype(before[name], after[name]).removed,
    ]),
  );
}

function readMeasurement(result) {
  if (result.code !== 0) prematureExit(result);
  const match = result.stderr.match(/^PROTOTYPE_RESULT (.+)$/m);
  assert.ok(match, "Process did not return prototype snapshots");
  const { node, before, afterWorkload, checkpoints } = JSON.parse(match[1]);
  return {
    node,
    workloadRemovals: removedProperties(before, afterWorkload),
    checkpoints,
  };
}

function compareRuns(project, baseline, seeded, guidance) {
  assert.equal(baseline.node, seeded.node);
  assert.deepEqual(baseline.evidence, seeded.evidence);
  assert.equal(baseline.checkpoints.length, 20);
  assert.equal(seeded.checkpoints.length, baseline.checkpoints.length);
  const deletionCases = seeded.checkpoints.map((test, index) => {
    const control = baseline.checkpoints[index];
    const { subject, phase, style, property } = test;
    const location = guidance?.locations[index];
    const fixtureId = `${project}:${subject}:${phase}`;
    assert.deepEqual(
      [subject, phase, style, property],
      [control.subject, control.phase, control.style, control.property],
    );
    assert.ok(
      !control.remainsAbsent && !control.operationExecuted,
      `${fixtureId} changed during baseline`,
    );
    if (location) {
      assert.equal(location.subject, subject);
      assert.equal(
        test.operationExecuted,
        location.flagged && test.reached,
        `${fixtureId} did not follow CodeQL's selection`,
      );
    } else {
      assert.ok(
        control.reached && test.reached,
        `${fixtureId} did not execute in both runs`,
      );
      assert.ok(
        test.removalApplied && test.remainsAbsent,
        `${fixtureId} did not produce the expected ground truth`,
      );
    }
    const reportedRemovals = test.operationExecuted
      ? detectChange({ fixtureId, control, test }, "deletion").properties
      : [];
    return {
      subject,
      phase,
      style,
      property,
      expectedDeletion: true,
      detected: reportedRemovals.includes(property),
      ...(location && {
        codeql: {
          ...location,
          checkpointReached: test.reached,
          operationExecuted: test.operationExecuted,
          removalVerified: test.removalApplied && test.remainsAbsent,
        },
      }),
      reportedRemovals,
      baselineRemovals: comparePrototype(control.before, control.after).removed,
      snapshots: {
        before: test.before,
        baselineAfter: control.after,
        seededAfter: test.after,
      },
    };
  });
  const detected = deletionCases.filter((test) => test.detected).length;
  const discovery = guidance && {
    codeqlVersion: guidance.codeqlVersion,
    otherSourceCandidates: guidance.appCandidateCount,
    seededLocations: deletionCases.length,
    flaggedLocations: deletionCases.filter((test) => test.codeql.flagged)
      .length,
    reachedFlaggedLocations: deletionCases.filter(
      (test) => test.codeql.operationExecuted,
    ).length,
    confirmedDeletions: deletionCases.filter(
      (test) => test.codeql.removalVerified && test.detected,
    ).length,
  };
  return {
    node: seeded.node,
    evidence: seeded.evidence,
    workloadRemovals: baseline.workloadRemovals,
    seededRunBuiltinRemovals: seeded.workloadRemovals,
    summary: {
      tested: deletionCases.length,
      detected,
      missed: deletionCases.length - detected,
    },
    ...(discovery && { discovery }),
    deletionCases,
  };
}

function probeEnvironment(kind, subjects, phases, seedDeletions, guidance) {
  return {
    BENCHMARK_DELETION_PLAN: JSON.stringify({
      kind,
      subjects,
      phases,
      seedDeletions,
      guidance,
    }),
  };
}

async function setupMongo(scratch, port) {
  const db = join(scratch, "db");
  await mkdir(db);
  const server = launch(join(mongoBin, "mongod"), [
    "--bind_ip",
    "127.0.0.1",
    "--port",
    String(port),
    "--dbpath",
    db,
    "--replSet",
    "benchmark",
    "--logpath",
    join(scratch, "mongo.log"),
  ]);
  const signal = AbortSignal.timeout(45_000);
  const mongo = (expression) =>
    exec(
      join(mongoBin, "mongo"),
      [
        "--quiet",
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--eval",
        expression,
      ],
      { timeout: 5_000, signal },
    );
  try {
    await Promise.race([
      (async () => {
        await retryConnection(
          () => mongo("quit(0)"),
          () => true,
          signal,
        );
        await mongo(
          `quit(rs.initiate({_id: "benchmark", members: [{_id: 0, host: "127.0.0.1:${port}"}]}).ok === 1 ? 0 : 1)`,
        );
        await retryConnection(
          () =>
            mongo(
              "quit(db.adminCommand({hello: 1}).isWritablePrimary ? 0 : 1)",
            ),
          () => true,
          signal,
        );
      })(),
      server.done.then(prematureExit),
    ]);
    return server;
  } catch (error) {
    server.child.kill();
    await server.done.catch(() => {});
    const log = await readFile(join(scratch, "mongo.log"), "utf8").catch(
      () => "",
    );
    throw new Error(
      `MongoDB setup failed: ${error.message}\n${log.slice(-4000)}`,
      { cause: error },
    );
  }
}

async function runHttpApp(
  cwd,
  entry,
  subjects,
  seedDeletions,
  guidance,
  configure,
  exercise,
) {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const app = launch(node14, ["--require", probe, entry], {
    cwd,
    env: {
      ...process.env,
      PORT: String(port),
      ...configure(url),
      ...probeEnvironment(
        "http",
        subjects,
        httpPhases,
        seedDeletions,
        guidance,
      ),
    },
    timeout: 180_000,
    killSignal: "SIGKILL",
  });
  const signal = AbortSignal.timeout(150_000);
  const request = async (path) => {
    const response = await retryConnection(
      () => fetch(`${url}${path}`, { signal }),
      (error) => error.cause?.code === "ECONNREFUSED",
      signal,
    );
    assert.equal(response.status, 200, `GET ${path}`);
    return response;
  };
  try {
    const evidence = await Promise.race([
      exercise(request),
      app.done.then(prematureExit),
    ]);
    assert.ok(
      app.child.kill("SIGUSR2"),
      "Could not request the final snapshot",
    );
    return { evidence, ...readMeasurement(await app.done) };
  } finally {
    if (app.child.exitCode === null && app.child.signalCode === null) {
      app.child.kill("SIGKILL");
    }
    await app.done.catch(() => {});
  }
}

async function runHexo(source, scratch, _mongoPort, seedDeletions, guidance) {
  const site = join(scratch, seedDeletions ? "hexo-seeded" : "hexo-baseline");
  await mkdir(join(site, "node_modules"), { recursive: true });
  await mkdir(join(site, "source"));
  await mkdir(join(site, "scripts"));
  await symlink(source, join(site, "node_modules/hexo"), "dir");
  const pages = hexoPages.map((page) => [
    page,
    `<p>Benchmark page ${page}.</p>\n`,
  ]);
  await Promise.all([
    writeFile(
      join(site, "package.json"),
      JSON.stringify({
        name: "benchmark-site",
        private: true,
        hexo: { version: "5.4.0" },
        dependencies: { hexo: "5.4.0" },
      }),
    ),
    writeFile(join(site, "_config.yml"), 'title: Benchmark site\ntheme: ""\n'),
    writeFile(
      join(site, "scripts/benchmark.cjs"),
      `require(${JSON.stringify(probe)}).attachHexo(hexo);\n`,
    ),
    ...pages.map(([page, template]) =>
      writeFile(
        join(site, "source", page),
        `---\ntitle: Benchmark page\nlayout: false\n---\n${template}`,
      ),
    ),
  ]);
  const app = launch(
    process.execPath,
    ["--require", probe, join(source, "bin/hexo"), "generate"],
    {
      cwd: site,
      env: {
        ...process.env,
        ...probeEnvironment(
          "hexo",
          hexoPages,
          hexoPhases,
          seedDeletions,
          guidance,
        ),
      },
      timeout: 30_000,
      killSignal: "SIGKILL",
    },
  );
  const result = readMeasurement(await app.done);
  const generated = await Promise.all(
    pages.map(async ([page, template]) => {
      const path = `public/${page}`;
      const output = await readFile(join(site, path), "utf8");
      assert.equal(output, template);
      return { path, output: output.trim() };
    }),
  );
  return {
    evidence: { command: "hexo generate", generated },
    ...result,
  };
}

const projects = [
  {
    id: "hackathon-starter",
    revision: "53e1ead2b52af28b385ee5ae2b144bca0fd80732",
    subjects: hackathonPages.map(([path]) => path),
    run: (source, _scratch, mongoPort, seedDeletions, guidance) =>
      runHttpApp(
        source,
        "app.js",
        hackathonPages.map(([path]) => path),
        seedDeletions,
        guidance,
        () => ({
          BENCHMARK_BIND_LOOPBACK: "1",
          MONGODB_URI: `mongodb://127.0.0.1:${mongoPort}/hackathon_${seedDeletions ? "seeded" : "baseline"}?replicaSet=benchmark`,
          SESSION_SECRET: "local-benchmark-session",
        }),
        async (request) => {
          const evidence = [];
          for (const [path, text] of hackathonPages) {
            const response = await request(path);
            assert.ok(
              (await response.text()).includes(text),
              `Expected response text on ${path}`,
            );
            evidence.push({
              method: "GET",
              path,
              status: response.status,
              matchedHtml: text,
            });
          }
          return evidence;
        },
      ),
  },
  {
    id: "hexo",
    revision: "0c6380caa768f892e02372c553266871a296d774",
    subjects: hexoPages,
    run: runHexo,
  },
  {
    id: "rocket-chat",
    revision: "404cfffe3fcee219579efce47ee0cab114162c69",
    subjects: rocketEndpoints.map(([path]) => path),
    run: (source, _scratch, mongoPort, seedDeletions, guidance) =>
      runHttpApp(
        join(source, "apps/meteor/dist/bundle"),
        "main.js",
        rocketEndpoints.map(([path]) => path),
        seedDeletions,
        guidance,
        (url) => ({
          BIND_IP: "127.0.0.1",
          ROOT_URL: url,
          NODE_ENV: "production",
          MONGO_URL: `mongodb://127.0.0.1:${mongoPort}/rocketchat_${seedDeletions ? "seeded" : "baseline"}?replicaSet=benchmark`,
          MONGO_OPLOG_URL: `mongodb://127.0.0.1:${mongoPort}/local?replicaSet=benchmark`,
        }),
        async (request) => {
          const evidence = [];
          for (const [path, field] of rocketEndpoints) {
            const response = await request(path);
            const data = await response.json();
            assert.equal(data.success, true, path);
            if (field === "version") {
              assert.equal(data.version, "5.2");
            } else {
              assert.ok(
                Array.isArray(data[field]),
                `Expected an array in ${field} on ${path}`,
              );
            }
            evidence.push({
              method: "GET",
              path,
              status: response.status,
              verifiedField: field,
            });
          }
          return evidence;
        },
      ),
  },
];

const scratch = await mkdtemp(join(workspace, "runtime-"));
const guided = process.argv.includes("--codeql-guided");
let mongo;
try {
  const mongoPort = await freePort();
  mongo = await setupMongo(scratch, mongoPort);
  const cases = [];
  for (const project of projects) {
    const source = join(workspace, project.id);
    const revision = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: source,
      encoding: "utf8",
    }).trim();
    assert.equal(revision, project.revision);
    const guidance = guided
      ? guideRealAppDeletions(
          source,
          revision,
          project.subjects,
          join(scratch, `codeql-${project.id}`),
        )
      : undefined;
    if (guidance) {
      console.log(
        `${project.id}: CodeQL flagged ${guidance.locations.filter((location) => location.flagged).length}/${guidance.locations.length} seeded source locations`,
      );
    }
    const baseline = await project.run(
      source,
      scratch,
      mongoPort,
      false,
      guidance,
    );
    const seeded = await project.run(
      source,
      scratch,
      mongoPort,
      true,
      guidance,
    );
    const result = compareRuns(project.id, baseline, seeded, guidance);
    cases.push({ project: project.id, revision, ...result });
    console.log(
      `${project.id}: ${result.summary.detected}/${result.summary.tested} seeded deletions detected`,
    );
  }
  await writeFile(
    new URL(
      guided ? "../results/real-apps-codeql.json" : "../results/real-apps.json",
      import.meta.url,
    ),
    `${JSON.stringify(guided ? { query: "codeql/DeletionCandidate.ql", cases } : { cases }, null, 2)}\n`,
  );
} finally {
  if (mongo) {
    mongo.child.kill();
    await mongo.done;
  }
  await rm(scratch, { recursive: true, force: true });
}
