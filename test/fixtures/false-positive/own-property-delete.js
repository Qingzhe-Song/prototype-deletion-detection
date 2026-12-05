export function removeOwnProperty(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  return delete object[segments.at(-1)];
}

export function createFixture() {
  const prototype = { canApprove: true };
  const subject = Object.assign(Object.create(prototype), { canApprove: true });
  return {
    prototype,
    apply: (path) => removeOwnProperty(subject, path),
    decision: () => (subject.canApprove ? "allow" : "deny"),
  };
}
