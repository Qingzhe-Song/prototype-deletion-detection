export function removeOptionalPath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current?.[segment];
  return delete current?.[segments.at(-1)];
}

export function createFixture() {
  const prototype = { canAudit: true };
  const subject = Object.create(prototype);
  return {
    prototype,
    apply: (path) => removeOptionalPath(subject, path),
    decision: () => (subject.canAudit ? "allow" : "deny"),
  };
}
