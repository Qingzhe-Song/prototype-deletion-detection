# Expanded Silent Spring comparison

Recorded 2026-12-04 on Node.js v24.12.0 after the controlled A/B/C, direct Lodash, and CodeQL-guided runs passed their checks. This comparison uses the ten controlled fixture source files and three unique Lodash source versions behind the ten direct package cases.

## Reproduce

Run `npm ci` and complete the CodeQL 2.9.2 and Silent Spring setup in [discovery.md](discovery.md). Then run:

```sh
npm run evaluate:silent-spring
```

The script creates separate CodeQL databases under ignored `.work/silent-spring-expanded/`, runs Silent Spring revision `a48fcff103db2610555f31b5311e2bd74c5adb40` query `PrototypePollutingAnyFuncArgIsSource.ql`, and writes [silent-spring-expanded.json](silent-spring-expanded.json). It records the CodeQL version, Silent Spring revision, source hashes, source-wide reports, and per-case operation results. The three Lodash source files are each analyzed once, then their static reports are associated with the relevant version/path cases.

## Results and interpretation

| Set        | Cases | Query findings at tested operation | Runtime deletion cases | Cases with changed security decision |
| ---------- | ----: | ---------------------------------: | ---------------------: | -----------------------------------: |
| Controlled |    10 |               1 assignment control |                      6 |                                    5 |
| Lodash     |    10 |                                  0 |                      4 |                                    4 |

All 20 case sources were analyzed and the runs completed without setup failure. Silent Spring reported a source-wide assignment in `assignment-positive.js:5` and a property write in `restored-delete.js:9`. The latter follows the fixture's delete at line 8 and is not a deletion finding. Each unique Lodash version produced three source-wide assignment reports, none at the tested `baseUnset` delete statement. Package-wide reports are recorded, but they are not counted as reports for the tested deletion operation.

Nineteen tested operations had no Silent Spring operation finding. Those deletion operations are outside this query's assignment sink model; this is a completed run with no matching finding, not a setup failure. The query's result is static candidate evidence, while our paired runtime runs establish whether a prototype property disappeared and whether that changed the decision. The observed comparison is limited to these cases and this Silent Spring query; it does not establish the behavior of every Silent Spring mode or later release.
