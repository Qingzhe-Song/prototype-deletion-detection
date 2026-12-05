export function removePath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  return delete current[segments.at(-1)];
}

export function createFixture() {
  const prototype = { auditLabel: "internal" };
  const subject = Object.assign(Object.create(prototype), { role: "admin" });
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) => removePath(subject, path),
    decision: () => (subject.role === "admin" ? "allow" : "deny"),
  };
}
