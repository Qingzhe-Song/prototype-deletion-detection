/* global process */
const { writeSync } = require("node:fs");
const { Server: HttpServer } = require("node:http");
const { Server } = require("node:net");
const { basename } = require("node:path");

if (process.env.BENCHMARK_BIND_LOOPBACK === "1") {
  const listen = Server.prototype.listen;
  Server.prototype.listen = function (port, ...args) {
    if (String(port) === process.env.PORT && typeof args[0] === "function") {
      return listen.call(this, Number(port), "127.0.0.1", ...args);
    }
    return listen.call(this, port, ...args);
  };
}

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
      const prototype = Object.create(Function.prototype, {
        nonEnumerable: { value: true, configurable: true },
      });
      return Object.setPrototypeOf(function fixture() {}, prototype);
    },
    remove: (prototype, property) =>
      Reflect.deleteProperty(prototype, property),
  },
];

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
  if (!test || test.reached) return;
  test.reached = true;
  if (seedDeletions && test.selected) {
    const existed = Boolean(
      Object.getOwnPropertyDescriptor(test.prototype, test.property),
    );
    test.operationExecuted = true;
    test.remove(test.prototype, test.property);
    test.removalApplied =
      existed &&
      !Object.getOwnPropertyDescriptor(test.prototype, test.property);
  }
}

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
    const writeHead = response.writeHead;
    const end = response.end;
    response.writeHead = function (...parameters) {
      recordCheckpoint(path, "before-response-headers");
      return writeHead.apply(this, parameters);
    };
    response.end = function (...parameters) {
      recordCheckpoint(path, "before-response-end");
      return end.apply(this, parameters);
    };
    response.once("finish", () => recordCheckpoint(path, "response-finished"));
    recordCheckpoint(path, "before-request-dispatch");
    const handled = emit.call(this, event, ...args);
    recordCheckpoint(path, "after-request-dispatch");
    return handled;
  };
}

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
  hexo.extend.filter.register("after_post_render", (page) => {
    recordCheckpoint(basename(page.full_source), "after-page-render");
  });
  hexo.route.on("update", (path) =>
    recordCheckpoint(path, "output-route-updated"),
  );
};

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
  writeSync(2, `\nPROTOTYPE_RESULT ${JSON.stringify(report)}\n`);
});
process.once("SIGUSR2", () => process.exit(0));
