export function removeFromPrototype(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  const prototype = Object.getPrototypeOf(object);
  if (segments.length !== 2 || object[segments[0]] !== prototype) return false;
  return delete prototype[segments.at(-1)];
}
// Keep the policy role on the subject so it stays independent of the audit label.
export function createFixture() {
  const prototype = { auditLabel: "internal" };
  const subject = Object.assign(Object.create(prototype), { role: "admin" });
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) => removeFromPrototype(subject, path),
    decision: () => (subject.role === "admin" ? "allow" : "deny"),
  };
}
