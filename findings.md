# Findings

The controlled and package experiments used Node.js **24.12.0**. The application workloads used the Node.js versions listed in their results table below. Static analysis used CodeQL CLI **2.9.2** and the JavaScript query libraries pinned by Silent Spring revision `a48fcff103db2610555f31b5311e2bd74c5adb40`. [Setup and run](README.md#setup-and-run) · [Case-level results](results/)

## What is counted

Every case in the main comparison is **intended to leave a property deleted from the monitored prototype**. A deletion finding means the property existed before the call and was absent afterward. A CodeQL candidate is only a source location to investigate; the runtime detector checks whether deletion actually happened. Silent Spring is a static query, so its number is reports at the tested deletion operation, not runtime executions. All counts below refer to labeled cases, not distinct vulnerabilities.

## Matched deletion tests

The **same ten controlled deletion functions** and **same four vulnerable Lodash version/path cases** were checked with both tools. The assignment control and no-deletion controls are excluded from this table.

The ten controlled functions now use different implementation patterns: fixed dot-property deletion, direct prototype lookup, a property-presence guard, `Reflect.deleteProperty`, an array-only path, deletion followed by an exception, recursive traversal, a custom Proxy deletion trap, optional chaining, and reduce-based traversal. These are ten test patterns, not ten distinct JavaScript deletion operators or ten vulnerabilities. Their source files are in [intended-deletion](test/fixtures/intended-deletion/), and the style for each case is recorded in [controlled-deletions.json](results/controlled-deletions.json).

| Test set                | Tool or workflow                        | Deletion cases tested | Deletions reported |
| ----------------------- | --------------------------------------- | --------------------: | -----------------: |
| Controlled functions    | Our runtime detector, called directly   |                **10** |             **10** |
| Controlled functions    | CodeQL candidate → our runtime detector |                **10** |             **10** |
| Controlled functions    | Silent Spring query                     |                **10** |              **0** |
| Vulnerable Lodash paths | Our runtime detector, called directly   |                 **4** |              **4** |
| Vulnerable Lodash paths | CodeQL candidate → our runtime detector |                 **4** |              **4** |
| Vulnerable Lodash paths | Silent Spring query                     |                 **4** |              **0** |

Our [candidate query](codeql/DeletionCandidate.ql) now reports both `delete object[key]` expressions and `Reflect.deleteProperty` calls. It supplied a candidate for **all ten** controlled functions, and the runtime detector confirmed deletion in each one. All four selected Lodash cases also reached the detector and deleted the monitored property. The candidate query identifies places to test; it does not prove that caller input can reach them. [controlled-deletions.json](results/controlled-deletions.json), [discovery.json](results/discovery.json), and [lodash.json](results/lodash.json) contain the individual outputs.

Silent Spring's tested `PrototypePollutingAnyFuncArgIsSource.ql` query models possible prototype **assignments**. It reported **0/10** controlled deletion operations and **0/4** Lodash deletion operations. The separate assignment positive control produced **1/1** operation finding, showing the query ran successfully. These results are about this query and these cases; they do not establish what every Silent Spring mode would find. The full static reports, source hashes, and operation locations are in [silent-spring-expanded.json](results/silent-spring-expanded.json).

The Lodash positive set has **three** cases on version **4.17.21** and **one** wrapped-array path on **4.17.23**. The published [Lodash deletion advisory](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) and [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) motivate these selected paths. The results reproduce known behavior; they do not claim a new Lodash vulnerability.

## Consequence demo

The [local app](src/consequence-demo/) protects a real `/restricted` route with an inherited `blocked: true` flag. Before deletion, a request receives **HTTP 403** and no document content. The app then calls vulnerable Lodash **4.17.21** with `__proto__.blocked`; the flag disappears, our detector reports `blocked` removed, and the route returns **HTTP 200** with demo-only content. The reset button restores `blocked` on the test-owned prototype, returning the route to **HTTP 403** so the sequence can be repeated. This shows a consequence in a simulated access rule, not an exploit against a real document service. The measured state sequence is in [consequence-demo.json](results/consequence-demo.json).

## Separate false-positive tests

These tests are **not** included in the deletion comparison above. They check that our detector does not report a lasting prototype removal when none remains after the call.

| Test set                        | Functions or paths tested | False deletion findings |
| ------------------------------- | ------------------------: | ----------------------: |
| Controlled no-removal functions |                     **5** |                   **0** |
| Additional blocked Lodash paths |                     **6** |                   **0** |

The five controlled functions cover an own-property guard, deletion from a copy, an already absent property, deletion of an object's own property, and deletion followed by restoration. The restoration case shows the detector's definition: it compares prototype state before and after the call and does not report a transient deletion that is undone before return. Results: [false-positives.json](results/false-positives.json) and [lodash-controls.json](results/lodash-controls.json).

## Supporting configuration experiment

This experiment uses the ten controlled deletion functions above. **A** uses fixed paths with property names chosen for an addition test and checks for newly present prototype properties. **B** uses the same paths and checks for deleted properties. **C** keeps the deletion check and uses paths aimed at existing properties on the test prototypes. Comparing A with B isolates the check. Comparing B with C isolates the input selection.

| Configuration                                 | Test executions | Findings for configured check |
| --------------------------------------------- | --------------: | ----------------------------: |
| Injection-oriented inputs, addition check (A) |              40 |                             0 |
| Injection-oriented inputs, deletion check (B) |              40 |                             0 |
| Deletion-focused inputs, deletion check (C)   |              40 |                            40 |

Each configuration used four paths per function, the same five-second timeout, and a fixed order with no random seed. An execution is one path on one function with a fresh control and treated process. **All 40 C executions produced a deletion finding.** The four paths for each function reach the same target property. The array-only function uses four array paths. The per-input records include the observed changes to the prototype and to the fixture's security decision. [evaluation.json](results/evaluation.json)

## Runtime evaluation on three Silent Spring applications

We selected **Hackathon Starter**, an Express web application, **Hexo**, a static site generator, and **Rocket.Chat**, a Meteor messaging application. All three are listed in Silent Spring's `benchmark-popular-apps`, and we checked out the exact benchmark revisions. Each workload used the application's own entry point and ran in a fresh process. [Silent Spring benchmark artifact](https://github.com/KTH-LangSec/silent-spring/blob/a48fcff103db2610555f31b5311e2bd74c5adb40/.gitmodules)

Each application ran twice on the same four routes or pages. The baseline run left the test markers in place. In the seeded run, the harness removed a marker from its own prototype at each of **five checkpoints per route or page**, giving **20 known deletions per application**. Each case had a fresh test-owned prototype. The five patterns included dot and computed deletion, `Reflect.deleteProperty` on a class prototype, a numeric key on an array subclass, and a non-enumerable property on a function object's prototype.

For the HTTP applications, the checkpoints were before and after request dispatch, before headers, before response end, and when the response finished. For Hexo, they were before and after source processing, before and after page rendering, and when Hexo registered the output route. The harness verified that each checkpoint ran in both processes and that each seeded property was removed and stayed absent. A test policy read the property at the first checkpoint for each route or page. With the property present, the HTTP routes returned 403 with an access denied message and Hexo generated an access denied page. After deletion, the HTTP routes returned 200 with their normal responses and Hexo generated its normal page. The runtime detector compared the matched before-and-after snapshots for each case.

| Application (revision)        | Workloads                                                                | Node.js | Ordinary-run built-in removals | Seeded deletions detected |
| ----------------------------- | ------------------------------------------------------------------------ | ------- | -----------------------------: | ------------------------: |
| Hackathon Starter (`53e1ead`) | Home, sign-in, sign-up, and contact pages                                | 14.19.3 |                              0 |                     20/20 |
| Hexo (`0c6380c`)              | Generate and verify four HTML pages                                      | 24.11.0 |                              0 |                     20/20 |
| Rocket.Chat (`404cfff`)       | Server info, public settings, OAuth settings, and service configurations | 14.19.3 |                              0 |                     20/20 |

The detector caught **60/60** seeded deletions, and the test policy produced **12/12** changed route statuses or generated pages. The matched baselines produced zero findings on the test-owned prototypes and zero lasting removals on `Object.prototype`, `Array.prototype`, and `Function.prototype`. The policy was added by the harness, so these changes demonstrate a possible consequence during real application work rather than a native vulnerability in the applications. Full revisions, workload evidence, reported properties, and per-case snapshots are in [real-apps.json](results/real-apps.json).

The [application benchmark setup](README.md#application-benchmarks) covers the runtime dependencies and reproduction commands for both workflows.

## CodeQL-guided runtime evaluation on the same applications

We used the same revisions and workloads as above. For each application we archived the pinned source tree and added a test module with **20 distinct deletion statements**, one for each route or page and checkpoint. We ran [DeletionCandidate.ql](codeql/DeletionCandidate.ql) with CodeQL CLI **2.9.2** over the archived source tree. After the query finished, we matched its reports to the seeded statements by file, line, and function name.

The runtime harness used that match to select which test deletion functions to execute inside each application process. It checked whether the workload reached each selected function and whether its test-owned prototype retained the removal at the end of the run. The route and checkpoint mapping came from the benchmark design. The query classified source locations, and the runtime detector confirmed the observed prototype changes.

| Application       | Seeded source locations | Flagged by CodeQL | Flagged locations reached | Deletions confirmed |
| ----------------- | ----------------------: | ----------------: | ------------------------: | ------------------: |
| Hackathon Starter |                      20 |                20 |                        20 |                  20 |
| Hexo              |                      20 |                20 |                        20 |                  20 |
| Rocket.Chat       |                      20 |                20 |                        20 |                  20 |
| **Total**         |                  **60** |            **60** |                    **60** |              **60** |

The case-level results include the seeded source locations, the reports matched by CodeQL, the runtime confirmation for each case, and the changed test policy outputs. [real-apps-codeql.json](results/real-apps-codeql.json)

## Reproduce and limits

The README gives the installation and evaluation commands from a fresh checkout. The recorded experiment runs passed **30/30 automated tests**, along with ESLint and Prettier. [Setup and run](README.md#setup-and-run)

These are predefined functions and paths, so the counts do not measure search across arbitrary packages. The candidate query is broad and does not prove caller control, the Lodash public-API mapping is manual, and runtime snapshots see only lasting changes to monitored prototypes. Future work could add caller-input tracing, automate API mapping, and test more packages and input paths.
