export function operationLine(source, kind) {
  const lines = source.split("\n");
  const first =
    kind === "lodash"
      ? lines.findIndex((line) => line.includes("function baseUnset("))
      : 0;
  const marker =
    kind === "assignment"
      ? /current\[segments\.at\(-1\)\]\s*=/
      : /\bdelete\b|Reflect\.deleteProperty\(/;
  const nextFunction =
    kind === "lodash"
      ? lines.findIndex(
          (line, index) => index > first && /^ {4}function \w+\(/.test(line),
        )
      : -1;
  const relative = lines
    .slice(first, nextFunction < 0 ? undefined : nextFunction)
    .findIndex((line) => marker.test(line));
  if (first < 0 || relative < 0)
    throw new Error(`Could not locate ${kind} operation in analyzed source`);
  return first + relative + 1;
}
