export function removeOwnPath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) {
    if (!Object.hasOwn(current, segment)) return false;
    current = current[segment];
  }
  if (!Object.hasOwn(current, segments.at(-1))) return false;
  return delete current[segments.at(-1)];
}
// Put the flag on the prototype so the own-property guard has something to protect.
export function createFixture() {
  const prototype = { canApprove: true };
  const subject = Object.create(prototype);
  return {
    prototype,
    apply: (path) => removeOwnPath(subject, path),
    decision: () => (subject.canApprove ? "allow" : "deny"),
  };
}
