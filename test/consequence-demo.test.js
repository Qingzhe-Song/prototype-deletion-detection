import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import {
  createAccessGate,
  runDemoSequence,
} from "../src/consequence-demo/access-gate.js";
import { createDemoServer } from "../src/consequence-demo/server.js";

test("deleting a test-owned prototype block flag opens the gate", () => {
  // Check that the prototype shared by ordinary objects stays intact.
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

  // Verify that reset restores the starting decision and that a fresh gate has independent state.
  assert.equal(gate.reset().pageStatus, 403);
  assert.equal(gate.state().blockedPresent, true);
  assert.equal(gate.deleteBlock().pageStatus, 200);
  assert.equal(createAccessGate().state().pageStatus, 403);
  assert.deepEqual(
    Object.getOwnPropertyNames(Object.prototype),
    globalPrototypeBefore,
  );
  assert.deepEqual(runDemoSequence(), runDemoSequence());
});

test("the protected route changes from 403 to 200 only after deletion", async () => {
  const server = createDemoServer();
  // Let the OS assign a local port to avoid conflicts between test runs.
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await fetch(base);
    assert.equal(page.status, 200);
    const homepage = await page.text();
    assert.match(homepage, /Prototype deletion demo/);
    assert.equal((homepage.match(/<button\b/g) ?? []).length, 3);
    assert.doesNotMatch(homepage, /<script|stylesheet/);

    // Check both the denied status and the page body.
    const denied = await fetch(`${base}/restricted`);
    assert.equal(denied.status, 403);
    const deniedPage = await denied.text();
    assert.match(deniedPage, /Access denied/);
    assert.doesNotMatch(deniedPage, /Demo-only restricted content/);
    const deletion = await fetch(`${base}/delete-prototype`, {
      method: "POST",
      redirect: "manual",
    });
    assert.equal(deletion.status, 303);
    assert.equal(deletion.headers.get("location"), "/");

    const allowed = await fetch(`${base}/restricted`);
    assert.equal(allowed.status, 200);
    const allowedPage = await allowed.text();
    assert.match(allowedPage, /Restricted page/);
    assert.match(allowedPage, /Demo-only restricted content/);

    // Inspect the redirect before checking the reset state on a separate request.
    const reset = await fetch(`${base}/reset-prototype`, {
      method: "POST",
      redirect: "manual",
    });
    assert.equal(reset.status, 303);
    assert.equal((await fetch(`${base}/restricted`)).status, 403);

    const repeatedDeletion = await fetch(`${base}/delete-prototype`, {
      method: "POST",
      redirect: "manual",
    });
    assert.equal(repeatedDeletion.status, 303);
    assert.equal((await fetch(`${base}/restricted`)).status, 200);

    // Check that an existing page rejects an unsupported method.
    const unsupported = await fetch(`${base}/restricted`, { method: "POST" });
    assert.equal(unsupported.status, 405);
  } finally {
    // Close the listener even if an assertion fails.
    server.close();
    await once(server, "close");
  }
});
