# Detecting deletion-based prototype pollution

## Research question

Can inputs aimed at **existing prototype properties** find prototype-deletion bugs more often, or in fewer executions, than ordinary prototype-pollution inputs? A deletion has a demonstrated security consequence here only when a matched control and treated run make different decisions after the property disappears. A missing property alone is a confirmed deletion, not proof of an exploit.

The motivation is concrete: the [Lodash `_.unset`/`_.omit` advisory](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) describes removal of built-in prototype methods. The [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) shows that path segment representation can matter. This repository validates both behaviors against published Lodash versions and does not claim a new Lodash finding.

## Implementation

The [CodeQL candidate query](codeql/DeletionCandidate.ql) locates dynamic `delete` sites for manual review. It is deliberately broad and does not prove caller control. The controlled A/B/C and direct Lodash workflows do not require CodeQL; the discovery and Silent Spring workflows do. Ten controlled fixtures and manually reviewed Lodash adapters supply valid path inputs. Each test execution launches two fresh Node.js processes: one matched control without the operation and one treated run with it. The runner snapshots own properties of the monitored prototype before and after the operation, including when the operation throws. The detector compares those snapshots for removed or added properties. The impact check compares the control and treated decisions under otherwise equivalent conditions. It reports expected and observed decisions, deletion status, and whether a removed property changed the decision.

The runner uses a five-second process timeout. A failed or timed-out child produces an actionable error and is not counted as a negative finding. Snapshots can miss deletion followed by restoration within one call. The controlled fixtures use test-owned prototypes. Most Lodash cases use test-owned prototypes; the isolated `_.omit` cases use a test-owned property on `Object.prototype` because that API's copy behavior did not expose the vulnerability through a custom prototype. This version tests synchronous, manually adapted APIs, not arbitrary npm packages.

## Install and run

Requires Node.js **24.x** and npm. From a fresh checkout:

```sh
npm ci
npm test
npm run lint
npm run evaluate
npm run evaluate:lodash
```

`npm run evaluate` writes [results/evaluation.json](results/evaluation.json). `npm run evaluate:lodash` writes [results/lodash.json](results/lodash.json). Both use pinned npm dependencies and need no external service or CodeQL installation. The intentionally vulnerable Lodash test versions can cause `npm audit` to report a vulnerability; they are used only in isolated research fixtures.

The third workflow, `npm run evaluate:discovery`, and the expanded comparison, `npm run evaluate:silent-spring`, additionally need CodeQL 2.9.2 and the JavaScript libraries from the pinned Silent Spring submodule. See [results/discovery.md](results/discovery.md) and [results/silent-spring-expanded.md](results/silent-spring-expanded.md) for setup and reproduction commands. They write [results/discovery.json](results/discovery.json) and [results/silent-spring-expanded.json](results/silent-spring-expanded.json).

## Controlled fixtures and expectations

| Fixture               | Focused input                 | Prototype property before | Expected removal      | Expected control → treated decision |
| --------------------- | ----------------------------- | ------------------------- | --------------------- | ----------------------------------- |
| `security-delete`     | `__proto__.canApprove`        | `canApprove: true`        | Yes                   | `allow` → `deny`                    |
| `no-impact-delete`    | `__proto__.auditLabel`        | `auditLabel: 'internal'`  | Yes                   | `allow` → `allow`                   |
| `safe-delete`         | `__proto__.canApprove`        | `canApprove: true`        | No                    | `allow` → `allow`                   |
| `assignment-positive` | `__proto__.probe`             | `probe` absent            | No; addition expected | `deny` → `allow`                    |
| `denylist-delete`     | `__proto__.blocked`           | `blocked: true`           | Yes                   | `deny` → `allow`                    |
| `reflect-delete`      | `__proto__.canExport`         | `canExport: true`         | Yes                   | `allow` → `deny`                    |
| `array-only-delete`   | `['__proto__', 'canApprove']` | `canApprove: true`        | Yes                   | `allow` → `deny`                    |
| `throw-after-delete`  | `__proto__.canExport`         | `canExport: true`         | Yes                   | `allow` → `deny`                    |
| `restored-delete`     | `__proto__.canApprove`        | `canApprove: true`        | No net removal        | `allow` → `allow`                   |
| `copy-delete`         | `__proto__.canApprove`        | `canApprove: true`        | No                    | `allow` → `allow`                   |

`assignment-positive` is the positive control for assignment-oriented analysis. The expanded set includes a denylist bypass, `Reflect.deleteProperty`, an array-only path, deletion before an exception, restoration before return, and deletion from a copy. Tests also cover an already-absent property and isolation after a destructive run.

## Real Lodash validation

The proposal names Lodash 4.17.22 and 4.18.0 for its original and patched controls. **Lodash 4.17.22 is not published on npm**, so the nearest published vulnerable release, 4.17.21, is used. The [array bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) identifies 4.18.1 as the patched `lodash` package release; 4.18.0 is not the final patched control for that package. The package versions are pinned as npm aliases in `package-lock.json`.

| Function | Lodash version | Path                            | Expected/observed deletion | Matched decision  |
| -------- | -------------- | ------------------------------- | -------------------------- | ----------------- |
| `unset`  | 4.17.21        | `__proto__.canApprove`          | Yes / Yes                  | `allow` → `deny`  |
| `unset`  | 4.17.21        | `['__proto__', 'canApprove']`   | Yes / Yes                  | `allow` → `deny`  |
| `unset`  | 4.17.23        | `__proto__.canApprove`          | No / No                    | `allow` → `allow` |
| `unset`  | 4.17.23        | `['__proto__', 'canApprove']`   | No / No                    | `allow` → `allow` |
| `unset`  | 4.17.23        | `[['__proto__'], 'canApprove']` | Yes / Yes                  | `allow` → `deny`  |
| `unset`  | 4.18.1         | `__proto__.canApprove`          | No / No                    | `allow` → `allow` |
| `unset`  | 4.18.1         | `['__proto__', 'canApprove']`   | No / No                    | `allow` → `allow` |
| `unset`  | 4.18.1         | `[['__proto__'], 'canApprove']` | No / No                    | `allow` → `allow` |
| `omit`   | 4.17.21        | `__proto__.__dppProbe`          | Yes / Yes                  | `allow` → `deny`  |
| `omit`   | 4.18.1         | `__proto__.__dppProbe`          | No / No                    | `allow` → `allow` |

Each case invokes the actual npm `lodash` package in fresh processes. The `omit` pair monitors a test-owned `__dppProbe` property on the built-in prototype; process isolation prevents it from affecting other runs. A separate local-property deletion control confirms that ordinary `_.unset` behavior does not trigger a prototype finding. These ten package cases are separate from the A/B/C budget. See [results/lodash.json](results/lodash.json) for per-case outputs.

## Third category: CodeQL-guided Lodash detection

This separate workflow stages three pinned Lodash versions in `.work/`, runs the deletion candidate query once per version, and reads its SARIF results. Each source produced three dynamic delete candidates, including `baseUnset`. A reviewed adapter maps that internal function to the public `_.unset` API; other sites remain unsupported candidates. The detector runs only when CodeQL reports `baseUnset` for the version. Across five paths, it confirmed three deletions with matched `allow` → `deny` decisions; two paths made no deletion. CodeQL supplies candidate locations; runtime checks supply deletion and impact evidence. The mapping remains manual and version-specific.

## A/B/C design and measured results

The [proposal paper](proposal/proposal_paper.pdf) and [presentation](proposal/proposal_presentation.pdf) agree on the definitions below. The instructor and TA feedback requires an additional matched security-decision check; it does **not** change A/B/C. This resolves any ambiguity between the proposal's emphasis on property snapshots and the requested security-impact outcome: every configuration records deletion and decision outcomes, while its configured check determines what counts as a finding.

| Configuration | Inputs             | Finding check              | Findings | Confirmed deletion executions | Executions with security effect |
| ------------- | ------------------ | -------------------------- | -------: | ----------------------------: | ------------------------------: |
| A             | Injection-oriented | Added prototype property   |        4 |                             0 |                               0 |
| B             | Same inputs as A   | Removed prototype property |        0 |                             0 |                               0 |
| C             | Deletion-focused   | Same deletion check as B   |       11 |                            11 |                               9 |

**A versus B** isolates the contribution of the deletion check because the inputs are identical. **B versus C** isolates the contribution of deletion-focused inputs because the check is identical. All configurations run the same ten fixtures, four paths per fixture, and the same timeout: **40 paired test executions and 80 child processes per configuration**. The fixed input order uses no random seed. C's 11 deletion executions cover **six distinct fixtures**, five with a demonstrated security-relevant decision change. The array-only fixture's first finding is input 4; the other deletion fixtures' first finding is input 1. A's assignment control first appears at input 1, and B has no finding. Per-input expectations, observed decisions, errors, counts, and measured runtimes are in [results/evaluation.json](results/evaluation.json).

## Silent Spring comparison

[Silent Spring's paper](https://www.usenix.org/system/files/usenixsecurity23-shcherbakov.pdf) describes CodeQL-based prototype-pollution sink analysis and gadget analysis. Its [implementation documentation](https://github.com/KTH-LangSec/silent-spring) specifies CodeQL 2.9.2. We ran its high-recall `PrototypePollutingAnyFuncArgIsSource.ql` query on all ten controlled fixture files and the three Lodash source versions used by the ten direct cases. Its output reports possible **assignments** to a prototype. It is a static candidate report, not a runtime deletion or security-impact check. The comparison is limited to these sources and this query.

| Test set                  | Cases | Silent Spring reports at tested operation | Runtime cases with deletion | Runtime cases with decision effect |
| ------------------------- | ----: | ----------------------------------------: | --------------------------: | ---------------------------------: |
| Controlled fixtures       |    10 |                      1 assignment control |                           6 |                                  5 |
| Lodash version/path cases |    10 |                                         0 |                           4 |                                  4 |

There were **no setup failures**. The sources used by all 20 cases were analyzed successfully. Nineteen tested operations had no query finding; those deletion operations are outside the query's assignment sink model. The query had two source-wide reports in controlled files: the assignment control and a restoration write after a delete. It also returned three source-wide assignment reports per unique Lodash version, none at the tested `baseUnset` delete statement. Source-wide reports are not counted as deletion findings. Our broad deletion candidate query marked eight controlled delete statements, including guarded and restored cases; it did not mark `Reflect.deleteProperty`. See [results/deletion-candidates.csv](results/deletion-candidates.csv). The observed novelty is runtime deletion and matched decision evidence for these cases beyond this Silent Spring assignment query. It does not establish that every Silent Spring mode or later version misses deletion.

See [results/silent-spring-expanded.json](results/silent-spring-expanded.json) for all 20 per-case outcomes and [results/silent-spring-expanded.md](results/silent-spring-expanded.md) for setup and interpretation. The [original four-case record](results/silent-spring.md) remains as the earlier baseline.

## Limitations and next steps

The candidate query does not trace parameters to dynamic delete keys and misses `Reflect.deleteProperty`; manual review and adapters remain necessary. The A/B/C evaluation uses ten controlled fixtures and a fixed input order. The Lodash and CodeQL-guided workflows cover selected version/path combinations, not search effectiveness across real packages. A next study could add taint-aware candidate selection, more package adapters, randomized input orders with recorded seeds, and application-level effects beyond the fixture decisions. The runtime snapshot does not detect transient deletion followed by restoration, asynchronous work after return, or effects outside monitored prototypes.
