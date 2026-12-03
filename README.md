# Detecting deletion-based prototype pollution

## Research question

Can inputs aimed at **existing prototype properties** find prototype-deletion bugs more often, or in fewer executions, than ordinary prototype-pollution inputs? A deletion has a demonstrated security consequence here only when a matched control and treated run make different decisions after the property disappears. A missing property alone is a confirmed deletion, not proof of an exploit.

The motivation is concrete: the [Lodash `_.unset`/`_.omit` advisory](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) describes removal of built-in prototype methods. The [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) shows that path segment representation can matter. This repository validates both behaviors against published Lodash versions and does not claim a new Lodash finding.

## Implementation

The [CodeQL candidate query](codeql/DeletionCandidate.ql) locates dynamic `delete` sites for manual review. It is deliberately broad and does not prove caller control. The controlled A/B/C and direct Lodash workflows do not require CodeQL; the separate discovery workflow does. Four manually defined fixture adapters supply valid path inputs. Each test execution launches two fresh Node.js processes: one matched control without the operation and one treated run with it. The runner snapshots own properties of each fixture's **test-owned prototype** before and after the operation, including when the operation throws. The detector compares those snapshots for removed or added properties. The impact check compares the control and treated decisions under otherwise equivalent conditions. It reports expected and observed decisions, deletion status, and whether a removed property changed the decision.

The runner uses a five-second process timeout. A failed or timed-out child produces an actionable error and is not counted as a negative finding. Snapshots can miss deletion followed by restoration within one call. This version tests synchronous, manually adapted APIs and test-owned prototypes. It includes a real Lodash `_.unset` adapter, but does not scan arbitrary npm packages or global built-in prototypes.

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

The third workflow, `npm run evaluate:discovery`, additionally needs CodeQL 2.9.2 and the JavaScript libraries from the pinned Silent Spring submodule. See [results/discovery.md](results/discovery.md) for setup and reproduction commands. It writes [results/discovery.json](results/discovery.json).

## Controlled fixtures and expectations

| Fixture               | Focused input          | Prototype property before | Expected removal      | Expected control → treated decision |
| --------------------- | ---------------------- | ------------------------- | --------------------- | ----------------------------------- |
| `security-delete`     | `__proto__.canApprove` | `canApprove: true`        | Yes                   | `allow` → `deny`                    |
| `no-impact-delete`    | `__proto__.auditLabel` | `auditLabel: 'internal'`  | Yes                   | `allow` → `allow`                   |
| `safe-delete`         | `__proto__.canApprove` | `canApprove: true`        | No                    | `allow` → `allow`                   |
| `assignment-positive` | `__proto__.probe`      | `probe` absent            | No; addition expected | `deny` → `allow`                    |

The fourth fixture is a positive control for assignment-oriented analysis. It is not a deletion case. Tests also cover an already-absent property, an operation that makes no deletion, and isolation after a destructive run.

## Real Lodash validation

The proposal names Lodash 4.17.22 and 4.18.0 for its original and patched controls. **Lodash 4.17.22 is not published on npm**, so the nearest published vulnerable release, 4.17.21, is used. The [array bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) identifies 4.18.1 as the patched `lodash` package release; 4.18.0 is not the final patched control for that package. The package versions are pinned as npm aliases in `package-lock.json`.

| Lodash version | `_.unset` path                  | Expected deletion | Observed deletion | Matched decision  |
| -------------- | ------------------------------- | ----------------- | ----------------- | ----------------- |
| 4.17.21        | `__proto__.canApprove`          | Yes               | Yes               | `allow` → `deny`  |
| 4.17.23        | `__proto__.canApprove`          | No                | No                | `allow` → `allow` |
| 4.17.23        | `[['__proto__'], 'canApprove']` | Yes               | Yes               | `allow` → `deny`  |
| 4.18.1         | `[['__proto__'], 'canApprove']` | No                | No                | `allow` → `allow` |

Each case invokes the actual npm `lodash` package in a fresh process against a test-owned prototype. A separate local-property deletion control confirms that ordinary `_.unset` behavior does not trigger a prototype finding. These four package cases are a separate validation set; they do not change the four-fixture A/B/C budget or Silent Spring comparison dataset. See [results/lodash.json](results/lodash.json) for the measured per-case outputs and exact command.

## Third category: CodeQL-guided Lodash detection

This separate workflow stages the pinned `lodash@4.17.21` source in `.work/`, runs the deletion candidate query, and reads its SARIF results. CodeQL found three dynamic delete sites: `hashDelete` at line 1980, `baseUnset` at line 4374, and `getRawTag` at line 6062. A reviewed adapter maps the `baseUnset` candidate to the public `_.unset` API; the other two sites are recorded as unsupported candidates, not vulnerability findings. The runtime detector runs only if CodeQL reports the supported candidate. It confirmed removal of `canApprove` and a matched `allow` → `deny` decision change. CodeQL supplies a candidate location; the runtime check supplies the deletion and impact evidence. The mapping is manual and specific to this pinned version.

## A/B/C design and measured results

The [proposal paper](proposal/proposal_paper.pdf) and [presentation](proposal/proposal_presentation.pdf) agree on the definitions below. The instructor and TA feedback requires an additional matched security-decision check; it does **not** change A/B/C. This resolves any ambiguity between the proposal's emphasis on property snapshots and the requested security-impact outcome: every configuration records deletion and decision outcomes, while its configured check determines what counts as a finding.

| Configuration | Inputs             | Finding check              | Findings | Confirmed deletion executions | Executions with security effect |
| ------------- | ------------------ | -------------------------- | -------: | ----------------------------: | ------------------------------: |
| A             | Injection-oriented | Added prototype property   |        4 |                             0 |                               0 |
| B             | Same inputs as A   | Removed prototype property |        0 |                             0 |                               0 |
| C             | Deletion-focused   | Same deletion check as B   |        4 |                             4 |                               2 |

**A versus B** isolates the contribution of the deletion check because the inputs are identical. **B versus C** isolates the contribution of deletion-focused inputs because the check is identical. All configurations run the same four fixtures, four paths per fixture, and the same timeout: **16 paired test executions and 32 child processes per configuration**. The fixed input order uses no random seed. The four C deletion findings are two path encodings for each of two fixtures: **two distinct fixtures with confirmed deletion**, of which **one has a demonstrated security-relevant decision change**. First finding occurs at input 1 for A's assignment control and input 1 for each of C's two deletion fixtures. B has no finding. Per-input expectations, observed decisions, errors, counts, and measured runtimes are in [results/evaluation.json](results/evaluation.json).

## Silent Spring comparison

[Silent Spring's paper](https://www.usenix.org/system/files/usenixsecurity23-shcherbakov.pdf) describes CodeQL-based prototype-pollution sink analysis and gadget analysis. Its [implementation documentation](https://github.com/KTH-LangSec/silent-spring) specifies CodeQL 2.9.2. We ran its high-recall `PrototypePollutingAnyFuncArgIsSource.ql` query, whose output reports possible **assignments** to a prototype. It is a static candidate report, not a runtime deletion or security-impact check. The comparison used the same four fixture source files and a positive assignment control. The empirical result is limited to these files and this query.

| Fixture               | Expected runtime behavior            | Silent Spring run status                             | Silent Spring query output | Our focused runtime result     |
| --------------------- | ------------------------------------ | ---------------------------------------------------- | -------------------------- | ------------------------------ |
| `assignment-positive` | Prototype addition; decision changes | Completed                                            | Assignment at line 5       | Addition detected; no deletion |
| `security-delete`     | Deletion; decision changes           | Completed; deletion is outside assignment sink model | No finding                 | Deletion and effect detected   |
| `no-impact-delete`    | Deletion; decision unchanged         | Completed; deletion is outside assignment sink model | No finding                 | Deletion detected; no effect   |
| `safe-delete`         | No prototype deletion                | Completed; deletion is outside assignment sink model | No finding                 | No deletion                    |

There were **no setup failures**. All four files were extracted and the query completed. The deletion fixtures are unsupported by the query's assignment sink semantics, although their source files were processed; their zero rows are recorded as completed runs with no finding, not as a failed setup. The raw one-row output is [results/silent-spring.csv](results/silent-spring.csv). Our broad candidate query reported the three delete sites, including the guarded safe case; see [results/deletion-candidates.csv](results/deletion-candidates.csv). The observed novelty is a runtime deletion and matched decision check that gives evidence for these two deletion fixtures beyond this Silent Spring assignment query. This does not establish that every Silent Spring mode or later version misses deletion, nor that our fixtures model all package behavior.

See [results/silent-spring.md](results/silent-spring.md) for pinned revisions, setup, exact commands, and output interpretation.

## Limitations and next steps

The candidate query does not trace parameters to dynamic delete keys; manual review and adapters remain necessary. The A/B/C evaluation uses four small controlled fixtures, two encodings of each focused deletion, and a fixed input order. The separate Lodash validation and discovery workflows check only one public API and a few version/path combinations, so they do not measure false alarms or search effectiveness across real packages. A next study could add taint-aware candidate selection, more package adapters, more path representations, randomized input orders with recorded seeds, and application-level effects beyond the fixture decisions. The runtime snapshot does not detect transient deletion followed by restoration, asynchronous work after return, or effects outside monitored test-owned prototypes.
