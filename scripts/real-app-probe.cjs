/* global process */
const { writeSync } = require("node:fs");
const { Server: HttpServer } = require("node:http");
const { Server } = require("node:net");
const { basename } = require("node:path");

// Restrict the benchmark listener to loopback when the app uses a port-only listen call.
if (process.env.BENCHMARK_BIND_LOOPBACK === "1") {
  const listen = Server.prototype.listen;
  Server.prototype.listen = function (port, ...args) {
    if (String(port) === process.env.PORT && typeof args[0] === "function") {
      return listen.call(this, Number(port), "127.0.0.1", ...args);
    }
    return listen.call(this, port, ...args);
  };
}

// Use fresh test-owned prototypes for the checkpoint fixtures.
const fixtureTypes = [
  {
    style: "dot deletion on an object prototype",
    property: "marker",
    create: () => Object.create({ marker: true }),
    remove: (prototype) => delete prototype.marker,
  },
  {
    style: "computed deletion on a null-parent prototype",
    property: "hiddenKey",
    // Give this fixture a prototype with no parent.
    create: () => {
      const prototype = Object.create(null);
      prototype.hiddenKey = true;
      return Object.create(prototype);
    },
    remove: (prototype, property) => delete prototype[property],
  },
  {
    style: "Reflect deletion on a class prototype",
    property: "method",
    create: () => {
      // A class supplies a non-enumerable method for the name snapshots.
      class Fixture {
        method() {}
      }
      return new Fixture();
    },
    remove: (prototype, property) =>
      Reflect.deleteProperty(prototype, property),
  },
  {
    style: "indexed deletion on an array subclass prototype",
    property: "2",
    create: () => {
      // Keep the index on a test-owned subclass prototype.
      class FixtureArray extends Array {}
      FixtureArray.prototype[2] = true;
      return new FixtureArray();
    },
    remove: (prototype) => delete prototype[2],
  },
  {
    style: "Reflect deletion on a function object's private prototype",
    property: "nonEnumerable",
    create: () => {
      // Track a configurable, non-enumerable marker on a private function prototype.
      const prototype = Object.create(Function.prototype, {
        nonEnumerable: { value: true, configurable: true },
      });
      return Object.setPrototypeOf(function fixture() {}, prototype);
    },
    remove: (prototype, property) =>
      Reflect.deleteProperty(prototype, property),
  },
];

// The launcher passes one plan to each application process.
const {
  kind,
  subjects,
  phases,
  seedDeletions,
  guidance = null,
} = JSON.parse(process.env.BENCHMARK_DELETION_PLAN);
const guidedOperations = guidance && require(guidance.modulePath);
const cases = new Map();
let siteIndex = 0;
// Build checkpoint state in the same order as the generated analysis locations.
for (const subject of subjects) {
  const checkpoints = new Map();
  phases.forEach((phase, index) => {
    const { style, property, create, remove } = fixtureTypes[index];
    const location = guidance?.locations[siteIndex];
    siteIndex += 1;
    const prototype = Object.getPrototypeOf(create());
    checkpoints.set(phase, {
      subject,
      phase,
      style,
      property,
      prototype,
      remove: location ? guidedOperations[location.functionName] : remove,
      selected: location?.flagged ?? true,
      // Capture all own names before any workload runs.
      before: Object.getOwnPropertyNames(prototype),
      reached: false,
      operationExecuted: false,
      removalApplied: false,
    });
  });
  cases.set(subject, checkpoints);
}

function recordCheckpoint(subject, phase) {
  const test = cases.get(subject)?.get(phase);
  // A checkpoint only records its first visit.
  if (!test || test.reached) return;
  test.reached = true;
  if (seedDeletions && test.selected) {
    const existed = Boolean(
      Object.getOwnPropertyDescriptor(test.prototype, test.property),
    );
    test.operationExecuted = true;
    test.remove(test.prototype, test.property);
    // Confirm that a property present at the checkpoint is now absent.
    test.removalApplied =
      existed &&
      !Object.getOwnPropertyDescriptor(test.prototype, test.property);
  }
}

function blockedByTestPolicy(subject) {
  // Read one consistent test marker for each subject’s policy decision.
  const firstPhase = phases[0];
  const test = cases.get(subject)?.get(firstPhase);
  return Boolean(test?.prototype[test.property]);
}

// Limit response instrumentation to the configured GET workload.
if (kind === "http") {
  const emit = HttpServer.prototype.emit;
  HttpServer.prototype.emit = function (event, ...args) {
    const [request, response] = args;
    if (
      event !== "request" ||
      request.method !== "GET" ||
      !cases.has(request.url)
    ) {
      return emit.call(this, event, ...args);
    }
    const path = request.url;
    // Keep the original methods for normal response handling.
    const writeHead = response.writeHead;
    const write = response.write;
    const end = response.end;
    response.writeHead = function (...parameters) {
      recordCheckpoint(path, "before-response-headers");
      if (blockedByTestPolicy(path)) {
        parameters[0] = 403;
        // Discard headers that describe the original body before sending the policy response.
        this.removeHeader("Content-Length");
        this.removeHeader("Content-Encoding");
        this.setHeader("Content-Type", "text/plain; charset=utf-8");
      }
      return writeHead.apply(this, parameters);
    };
    response.write = function (...parameters) {
      if (!blockedByTestPolicy(path)) return write.apply(this, parameters);
      // Honor the write callback when the test policy suppresses a chunk.
      const callback = parameters.find((value) => typeof value === "function");
      if (callback) callback();
      return true;
    };
    response.end = function (...parameters) {
      recordCheckpoint(path, "before-response-end");
      if (blockedByTestPolicy(path)) {
        const callback = parameters.find(
          (value) => typeof value === "function",
        );
        return end.call(this, "Access denied by test policy.\n", callback);
      }
      return end.apply(this, parameters);
    };
    // Record the finish checkpoint after the response has been handed off.
    response.once("finish", () => recordCheckpoint(path, "response-finished"));
    recordCheckpoint(path, "before-request-dispatch");
    const handled = emit.call(this, event, ...args);
    recordCheckpoint(path, "after-request-dispatch");
    return handled;
  };
}

// Map Hexo lifecycle events to the same kind of checkpoint records.
exports.attachHexo = (hexo) => {
  hexo.source.on("processBefore", ({ path }) =>
    recordCheckpoint(path, "before-source-processing"),
  );
  hexo.source.on("processAfter", ({ path }) =>
    recordCheckpoint(path, "after-source-processing"),
  );
  hexo.extend.filter.register("before_post_render", (page) => {
    recordCheckpoint(basename(page.full_source), "before-page-render");
  });
  // Apply the test policy to the rendered page before Hexo publishes it.
  hexo.extend.filter.register("after_post_render", (page) => {
    recordCheckpoint(basename(page.full_source), "after-page-render");
    if (blockedByTestPolicy(basename(page.full_source))) {
      page.content = "<p>Access denied by test policy.</p>\n";
    }
    return page;
  });
  hexo.route.on("update", (path) =>
    recordCheckpoint(path, "output-route-updated"),
  );
};

// Track built-in prototypes across the workload as a separate measurement.
const prototypes = {
  "Object.prototype": Object.prototype,
  "Array.prototype": Array.prototype,
  "Function.prototype": Function.prototype,
};

function snapshotBuiltins() {
  return Object.fromEntries(
    Object.entries(prototypes).map(([name, prototype]) => [
      name,
      Object.getOwnPropertyNames(prototype),
    ]),
  );
}

const before = snapshotBuiltins();
// Read final property names at exit to check that changes persisted.
process.once("exit", () => {
  const checkpoints = Array.from(cases.values()).flatMap((subject) =>
    Array.from(subject.values(), (test) => ({
      subject: test.subject,
      phase: test.phase,
      style: test.style,
      property: test.property,
      reached: test.reached,
      operationExecuted: test.operationExecuted,
      removalApplied: test.removalApplied,
      before: test.before,
      after: Object.getOwnPropertyNames(test.prototype),
      remainsAbsent: !Object.getOwnPropertyDescriptor(
        test.prototype,
        test.property,
      ),
    })),
  );
  const report = {
    node: process.version,
    before,
    afterWorkload: snapshotBuiltins(),
    checkpoints,
  };
  // Write synchronously because the process is already exiting.
  writeSync(2, `\nPROTOTYPE_RESULT ${JSON.stringify(report)}\n`);
});
// The launcher uses this signal to finish the HTTP workload and collect the report.
process.once("SIGUSR2", () => process.exit(0));
