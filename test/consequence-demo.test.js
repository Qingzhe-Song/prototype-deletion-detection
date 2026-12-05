import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createDemoServer } from "../src/consequence-demo/server.js";
import { runComparison } from "../src/consequence-demo/scenario.js";

test("vulnerable Lodash deletion changes access and the patched version preserves it", () => {
  const globalPrototypeBefore = Object.getOwnPropertyNames(Object.prototype);
  const first = runComparison();
  const second = runComparison();
  assert.deepEqual(first, second);
  assert.deepEqual(
    Object.getOwnPropertyNames(Object.prototype),
    globalPrototypeBefore,
  );
  assert.equal(first.cases.length, 2);

  const vulnerable = first.cases.find((item) => item.id === "vulnerable");
  const patched = first.cases.find((item) => item.id === "patched");
  assert.equal(vulnerable.lodashVersion, "4.17.21");
  assert.deepEqual(vulnerable.before, { blockedPresent: true, access: "deny" });
  assert.deepEqual(vulnerable.after, {
    blockedPresent: false,
    access: "allow",
  });
  assert.equal(vulnerable.detector.finding, true);
  assert.deepEqual(vulnerable.detector.removedProperties, ["blocked"]);

  assert.equal(patched.lodashVersion, "4.18.1");
  assert.deepEqual(patched.before, { blockedPresent: true, access: "deny" });
  assert.deepEqual(patched.after, { blockedPresent: true, access: "deny" });
  assert.equal(patched.detector.finding, false);
  assert.deepEqual(patched.detector.removedProperties, []);
});

test("the Node server serves the demo and its measured comparison", async () => {
  const server = createDemoServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(
      await page.text(),
      /One deleted flag can change who gets access/,
    );

    const response = await fetch(`${base}/api/comparison`);
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("content-type"),
      "application/json; charset=utf-8",
    );
    const comparison = await response.json();
    assert.equal(comparison.cases[0].detector.finding, true);
    assert.equal(comparison.cases[1].detector.finding, false);

    const unsupported = await fetch(`${base}/api/comparison`, {
      method: "POST",
    });
    assert.equal(unsupported.status, 405);
  } finally {
    server.close();
    await once(server, "close");
  }
});
