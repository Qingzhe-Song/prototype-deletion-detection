export function removePath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  if (segments.at(-1) !== "canApprove") return false;
  return delete current.canApprove;
}

export function createFixture() {
  const prototype = { canApprove: true };
  const subject = Object.create(prototype);
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) => removePath(subject, path),
    decision: () => (subject.canApprove ? "allow" : "deny"),
  };
}
