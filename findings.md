# Findings

Measured on **2026-12-04** with Node.js **v24.12.0**, CodeQL CLI **2.9.2**, and Silent Spring revision `a48fcff103db2610555f31b5311e2bd74c5adb40`. See [README.md](README.md) for setup. The tables summarize the experiments; [results/](results/) holds the generated case-level data.

## What the numbers mean

A **CodeQL candidate** is a source location worth testing. A **confirmed deletion** means a property existed on the monitored prototype before the test and was absent afterward. A candidate is not automatically a deletion. A **Silent Spring operation finding** is a report at the exact operation tested; its reports elsewhere in the same source file do not count as findings for that operation. Each runtime test uses fresh processes so one case cannot affect the next.

The published [Lodash deletion advisory](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) and [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) motivate the Lodash cases. These experiments reproduce selected behavior; they do not claim a new Lodash vulnerability.

## Main result: four experiments

“Tests run” counts the labeled cases evaluated by each workflow. Our controlled CodeQL workflow evaluated ten cases, but only eight reached its runtime detector; the other two are explained below. Silent Spring is a static source query, so its result means a report at the tested deletion operation, not a runtime check.

| Experiment                                           | Tests run | Prototype deletions detected |
| ---------------------------------------------------- | --------: | ---------------------------: |
| Our CodeQL → detector workflow: controlled functions |    **10** |                        **5** |
| Our CodeQL → detector workflow: Lodash               |     **5** |                        **3** |
| Silent Spring: controlled functions                  |    **10** |                        **0** |
| Silent Spring: Lodash                                |    **10** |                        **0** |

The two tools tested the same ten controlled source files. The five guided Lodash cases are included in Silent Spring's ten Lodash cases. These totals describe **test cases**, not distinct bugs. Silent Spring's selected `PrototypePollutingAnyFuncArgIsSource.ql` query looks for possible prototype **assignments**, so its zero deletion reports apply only to that query and these cases. It did report the one controlled assignment positive control, confirming that the query ran.

### Why include cases without a lasting deletion?

A detector that reported every `delete` statement as a prototype deletion would appear successful if we tested only vulnerable functions. The controlled set includes cases that should produce a finding and cases that should not:

| Expected result after the call                  |  Cases | Reached runtime detector | Deletions detected |
| ----------------------------------------------- | -----: | -----------------------: | -----------------: |
| Prototype property remains deleted              |      6 |                        5 |                  5 |
| No lasting removal from the monitored prototype |      3 |                        3 |                  0 |
| Assignment control for Silent Spring            |      1 |                        0 |                  0 |
| **Total**                                       | **10** |                    **8** |              **5** |

The runtime detector found **all five lasting deletions it was given** and reported **zero** deletions in the three no-lasting-removal cases. One of those three briefly deletes a property and restores it before returning; this snapshot-based detector measures the state **after** the call, not every intermediate operation. The sixth lasting deletion used `Reflect.deleteProperty`. CodeQL did not supply that candidate, so our runtime detector was never called for it in the guided workflow. A separate direct runtime test confirmed the deletion. [discovery.json](results/discovery.json) records the guided results, and [silent-spring-expanded.json](results/silent-spring-expanded.json) records the direct runtime reference. All analyses completed without setup failure.

### Lodash results by version

| Lodash version | Guided tests run | Guided deletions detected | Direct tests run | Direct deletions detected |
| -------------- | ---------------: | ------------------------: | ---------------: | ------------------------: |
| 4.17.21        |                2 |                         2 |                3 |                         3 |
| 4.17.23        |                2 |                         1 |                3 |                         1 |
| 4.18.1         |                1 |                         0 |                4 |                         0 |
| **Total**      |            **5** |                     **3** |           **10** |                     **4** |

The direct tests include the five guided cases plus five other version/path cases. Version **4.17.21** deleted on the tested paths. Version **4.17.23** blocked ordinary paths but still deleted through one wrapped-array path. Version **4.18.1** did not delete on the tested paths. These are version/path cases, not distinct package functions. The guided query found three dynamic `delete` sites per version, but only its reviewed `baseUnset` → `_.unset` adapter was tested. Silent Spring analyzed each Lodash version source once and had **zero reports at the tested deletion operation** across all ten paths; its three reports per source were elsewhere in the file. Individual paths and outputs are in [discovery.json](results/discovery.json), [lodash.json](results/lodash.json), and [silent-spring-expanded.json](results/silent-spring-expanded.json).

## Supporting A/B/C experiment

The [proposal paper](proposal/proposal_paper.pdf) and [presentation](proposal/proposal_presentation.pdf) define A/B/C as follows. **A** uses injection-oriented paths and checks for prototype property addition. **B** uses the same paths and checks for deletion. **C** uses deletion-focused paths and the same deletion check as B. A versus B changes only the check; B versus C changes only the path set. The instructor and TA's additional impact check is still recorded in the raw results but is outside this summary.

| Configuration | Tests run | Deletions detected |
| ------------- | --------: | -----------------: |
| A             |        40 |                  0 |
| B             |        40 |                  0 |
| C             |        40 |                 11 |

The same ten fixtures, four paths per fixture, fixed input order, and five-second timeout were used in each configuration. One test execution is one path on one fixture with a fresh control and treated process; **40 test executions mean 80 child processes** per configuration. No random seed applies. A's four addition findings came from the assignment control. B's paths did not remove existing prototype properties. C's 11 deletion findings span six fixtures and include repeated paths; they are not 11 distinct bugs. Full per-input expectations and outputs are in [evaluation.json](results/evaluation.json).

## Reproduce and limits

From a fresh checkout, run `npm ci`, `npm test`, `npm run evaluate`, and `npm run evaluate:lodash`. After the CodeQL and Silent Spring setup in [README.md](README.md), run `npm run evaluate:discovery` and `npm run evaluate:silent-spring`. The measured project passed **23/23 automated tests**, ESLint, and Prettier. Results go to the JSON files linked above; earlier four-fixture query CSVs remain in [results/](results/).

The paths were predefined, so this study does not measure search across arbitrary packages. Our broad CodeQL query misses `Reflect.deleteProperty`, and the Lodash candidate-to-public-API mapping is manual. Runtime snapshots miss deletions restored before the operation returns and effects on unmonitored prototypes. The Silent Spring comparison applies to its selected assignment query, not every analysis mode or version. Future work could broaden deletion syntax, automate candidate-to-API mapping, and test more packages and paths.
