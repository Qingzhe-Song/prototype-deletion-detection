# Findings

Measured on **2026-12-04** with Node.js **v24.12.0**, CodeQL CLI **2.9.2**, and Silent Spring revision `a48fcff103db2610555f31b5311e2bd74c5adb40`. See [README.md](README.md) for setup. The tables summarize the experiments; [results/](results/) holds the generated case-level data.

## What the numbers mean

A **CodeQL candidate** is a source location worth testing. A **confirmed deletion** means a property existed on the monitored prototype before the test and was absent afterward. A candidate is not automatically a deletion. A **Silent Spring operation finding** is a report at the exact operation tested; its reports elsewhere in the same source file do not count as findings for that operation. Each runtime test uses fresh processes so one case cannot affect the next.

The published [Lodash deletion advisory](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) and [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) motivate the Lodash cases. These experiments reproduce selected behavior; they do not claim a new Lodash vulnerability.

## Main result: four experiments

| Experiment                                            |                                               Cases | Source-level result                                                                     | Confirmed deletion result                                                                              |
| ----------------------------------------------------- | --------------------------------------------------: | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1. Our CodeQL-guided detector on controlled functions |                                         10 fixtures | Candidate at **8 of 9** deletion operations; the tenth fixture is an assignment control | **5 of 8** candidate-backed runs deleted a prototype property                                          |
| 2. Our CodeQL-guided detector on Lodash               |                                5 version/path cases | Supported `baseUnset` candidate for **5 of 5** cases                                    | **3 of 5** cases deleted a prototype property                                                          |
| 3. Silent Spring on the same controlled functions     |                                         10 fixtures | **0 of 9** deletion operations reported; **1 of 1** assignment control reported         | **6 of 10** fixtures delete in separate runtime reference runs; Silent Spring itself does not run them |
| 4. Silent Spring on Lodash                            | 10 version/path cases, including the 5 guided cases | **0 of 10** tested deletion operations reported                                         | **4 of 10** cases delete in separate runtime reference runs; Silent Spring itself does not run them    |

The tools use different methods. Our workflow checks CodeQL's deletion candidates at runtime. The tested Silent Spring query, `PrototypePollutingAnyFuncArgIsSource.ql`, looks for possible prototype **assignments**. Its successful assignment-control result shows that the query ran; its zero deletion-operation findings are limited to this query and these cases. The five guided Lodash cases are contained in the ten-case Silent Spring set, so those counts must not be added as independent vulnerabilities.

### What happened to the controlled fixtures?

| Fixture group                               |  Count | CodeQL candidate | Our detector ran | Guided deletions | Interpretation                                                                         |
| ------------------------------------------- | -----: | ---------------: | ---------------: | ---------------: | -------------------------------------------------------------------------------------- |
| Deletion reached the monitored prototype    |      5 |                5 |                5 |                5 | The full CodeQL → detector path found these removals.                                  |
| Delete syntax, but no net prototype removal |      3 |                3 |                3 |                0 | A source candidate alone would have been misleading.                                   |
| `Reflect.deleteProperty`                    |      1 |                0 |                0 |                0 | Our candidate query missed this deletion; a separate direct runtime test confirmed it. |
| Assignment positive control                 |      1 |                0 |                0 |                0 | It is intentionally outside our deletion query; Silent Spring reported its assignment. |
| **Total**                                   | **10** |            **8** |            **8** |            **5** | One known deletion was missed before runtime testing.                                  |

The first group includes deletions through ordinary paths, an array-only path, and a deletion followed by an exception. The second group includes a guarded delete, a deletion that is restored before return, and a delete from a copy. The controlled CodeQL analysis and runtime results are in [discovery.json](results/discovery.json); Silent Spring's per-fixture reports and the direct runtime reference are in [silent-spring-expanded.json](results/silent-spring-expanded.json). All source analyses completed without setup failure.

### How did the Lodash versions differ?

| Lodash version | CodeQL-guided deletions | Direct runtime deletions | Silent Spring findings at tested operation |
| -------------- | ----------------------: | -----------------------: | -----------------------------------------: |
| 4.17.21        |                 **2/2** |                  **3/3** |                                    **0/3** |
| 4.17.23        |                 **1/2** |                  **1/3** |                                    **0/3** |
| 4.18.1         |                 **0/1** |                  **0/4** |                                    **0/4** |
| **Total**      |                 **3/5** |                 **4/10** |                                   **0/10** |

The guided workflow scans three pinned Lodash sources and finds three dynamic `delete` sites per version. A reviewed adapter maps one of them, `baseUnset`, to public `_.unset`; the other two sites per version are not tested by this adapter. The direct ten-case set also includes `_.omit`. Version **4.17.21** reproduced deletion, **4.17.23** blocked ordinary paths but still deleted through one wrapped-array path, and **4.18.1** did not delete on the tested paths. These are version/path cases, not ten distinct package functions. See [discovery.json](results/discovery.json), [lodash.json](results/lodash.json), and [silent-spring-expanded.json](results/silent-spring-expanded.json) for individual paths and outputs. Silent Spring had three reports elsewhere in each unique Lodash source, but none at the tested deletion operation; those source-wide reports are not summed across paths.

## Supporting A/B/C experiment

The [proposal paper](proposal/proposal_paper.pdf) and [presentation](proposal/proposal_presentation.pdf) define A/B/C as follows. **A** uses injection-oriented paths and checks for prototype property addition. **B** uses the same paths and checks for deletion. **C** uses deletion-focused paths and the same deletion check as B. A versus B changes only the check; B versus C changes only the path set. The instructor and TA's additional impact check is still recorded in the raw results but is outside this summary.

| Configuration | Paths              | Check    | Test executions | Findings | Confirmed deletion executions | Fixtures with deletion |
| ------------- | ------------------ | -------- | --------------: | -------: | ----------------------------: | ---------------------: |
| A             | Injection-oriented | Addition |              40 |        4 |                             0 |                      0 |
| B             | Same as A          | Deletion |              40 |        0 |                             0 |                      0 |
| C             | Deletion-focused   | Deletion |              40 |       11 |                            11 |                      6 |

The same ten fixtures, four paths per fixture, fixed input order, and five-second timeout were used in each configuration. One test execution is one path on one fixture with a fresh control and treated process; **40 test executions mean 80 child processes** per configuration. No random seed applies. A's four findings came from the assignment control. B's paths did not remove existing prototype properties. C's 11 findings include repeated paths across six fixtures; they are not 11 distinct bugs. Full per-input expectations and outputs are in [evaluation.json](results/evaluation.json).

## Reproduce and limits

From a fresh checkout, run `npm ci`, `npm test`, `npm run evaluate`, and `npm run evaluate:lodash`. After the CodeQL and Silent Spring setup in [README.md](README.md), run `npm run evaluate:discovery` and `npm run evaluate:silent-spring`. The measured project passed **23/23 automated tests**, ESLint, and Prettier. Results go to the JSON files linked above; earlier four-fixture query CSVs remain in [results/](results/).

The paths were predefined, so this study does not measure search across arbitrary packages. Our broad CodeQL query misses `Reflect.deleteProperty`, and the Lodash candidate-to-public-API mapping is manual. Runtime snapshots miss deletions restored before the operation returns and effects on unmonitored prototypes. The Silent Spring comparison applies to its selected assignment query, not every analysis mode or version. Future work could broaden deletion syntax, automate candidate-to-API mapping, and test more packages and paths.
