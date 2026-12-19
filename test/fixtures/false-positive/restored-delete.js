export function removeThenRestore(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  const key = segments.at(-1);
  const descriptor = Object.getOwnPropertyDescriptor(current, key);
  if (!descriptor) return false;
  delete current[key];
  Object.defineProperty(current, key, descriptor);
  return true;
}
// Measure final property names to confirm that restoration cancels the net change.
export function createFixture() {
  const prototype = { canApprove: true };
  const subject = Object.create(prototype);
  return {
    prototype,
    apply: (path) => removeThenRestore(subject, path),
    decision: () => (subject.canApprove ? "allow" : "deny"),
  };
}
