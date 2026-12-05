import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import {
  createAccessGate,
  runDemoSequence,
} from "../src/consequence-demo/access-gate.js";
import { createDemoServer } from "../src/consequence-demo/server.js";

test("deleting a test-owned prototype block flag opens the gate", () => {
  const globalPrototypeBefore = Object.getOwnPropertyNames(Object.prototype);
  const gate = createAccessGate();
  assert.equal(gate.state().lodashVersion, "4.17.21");
  assert.equal(gate.state().blockedPresent, true);
  assert.equal(gate.state().pageStatus, 403);

  const afterDeletion = gate.deleteBlock();
  assert.equal(afterDeletion.blockedPresent, false);
  assert.equal(afterDeletion.pageStatus, 200);
  assert.equal(afterDeletion.lastDeletion.finding, true);
  assert.deepEqual(afterDeletion.lastDeletion.removedProperties, ["blocked"]);

  assert.equal(gate.reset().pageStatus, 403);
  assert.deepEqual(
    Object.getOwnPropertyNames(Object.prototype),
    globalPrototypeBefore,
  );
  assert.deepEqual(runDemoSequence(), runDemoSequence());
});

test("the protected route changes from 403 to 200 only after deletion", async () => {
  const server = createDemoServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(
      await page.text(),
      /A deleted prototype flag opens a blocked page/,
    );

    const denied = await fetch(`${base}/restricted`);
    assert.equal(denied.status, 403);
    const deniedPage = await denied.text();
    assert.match(deniedPage, /Access denied/);
    assert.doesNotMatch(deniedPage, /Demo-only document/);
    assert.equal(
      (await (await fetch(`${base}/api/state`)).json()).pageStatus,
      403,
    );

    const deletion = await fetch(`${base}/api/delete-block`, {
      method: "POST",
    });
    assert.equal(deletion.status, 200);
    const afterDeletion = await deletion.json();
    assert.equal(afterDeletion.pageStatus, 200);
    assert.deepEqual(afterDeletion.lastDeletion.removedProperties, ["blocked"]);

    const allowed = await fetch(`${base}/restricted`);
    assert.equal(allowed.status, 200);
    const allowedPage = await allowed.text();
    assert.match(allowedPage, /Internal document unlocked/);
    assert.match(allowedPage, /Demo-only document/);

    const reset = await fetch(`${base}/api/reset`, { method: "POST" });
    assert.equal(reset.status, 200);
    assert.equal((await reset.json()).pageStatus, 403);
    assert.equal((await fetch(`${base}/restricted`)).status, 403);

    const unsupported = await fetch(`${base}/restricted`, { method: "POST" });
    assert.equal(unsupported.status, 405);
  } finally {
    server.close();
    await once(server, "close");
  }
});
