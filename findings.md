# Findings

Measured on **2026-12-04** using Node.js **v24.12.0**. Use the commands in [README.md](README.md) to regenerate JSON and CSV data in [results/](results/). Every case in the saved runs met its predefined expectation.

## How to read the numbers

A **confirmed deletion** means a property owned by the monitored prototype before the operation was absent afterward. A **security effect** means that a matched control and treated run made different fixture decisions and the treated run confirmed a deletion. Each paired execution launches one fresh control and one fresh treated process. A **1** means yes; **0** means no. These fixture decisions demonstrate specific effects under controlled conditions, not full application exploits.

The published [Lodash deletion advisory](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) and [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) motivate the cases. This project reproduces selected behavior and does not claim a new Lodash vulnerability.

## 1. Controlled A/B/C experiment

The [proposal paper](proposal/proposal_paper.pdf) and [presentation](proposal/proposal_presentation.pdf) agree on A/B/C. Instructor and TA feedback adds a matched security-decision outcome without changing the configurations. All three record deletion and decisions; their configured checks determine what counts as a finding.

| Configuration | Input set                | Finding check              |
| ------------- | ------------------------ | -------------------------- |
| A             | Injection-oriented paths | Added prototype property   |
| B             | Same paths as A          | Removed prototype property |
| C             | Deletion-focused paths   | Same deletion check as B   |

**A vs B** isolates the contribution of the deletion check. **B vs C** isolates the contribution of deletion-focused inputs. Each uses the same ten fixtures, four paths per fixture, 5-second timeout, and fixed order: **40 paired test executions / 80 child processes** per configuration. No random seed applies. B's zero is expected for these injection-oriented paths, not a real-world recall estimate.

| Config | Paired executions | Findings | Deletion executions | Effect executions | Fixtures with deletion | Fixtures with effect |
| ------ | ----------------- | -------- | ------------------- | ----------------- | ---------------------- | -------------------- |
| A      | 40                | 4        | 0                   | 0                 | 0                      | 0                    |
| B      | 40                | 0        | 0                   | 0                 | 0                      | 0                    |
| C      | 40                | 11       | 11                  | 9                 | 6                      | 5                    |

### Per-fixture totals

Counts are out of **4 executions per configuration**. “First” means the input position of the first finding in that fixture. Decisions are for the first C input expected to delete, or input 1 for a negative fixture. The assignment control changes a decision through addition; that change does not count as a deletion effect.

| Fixture               | Prototype before         | A findings /4 | B findings /4 | C deletions /4 | C effects /4 | A first | C first | Expected decision | Observed decision |
| --------------------- | ------------------------ | ------------- | ------------- | -------------- | ------------ | ------- | ------- | ----------------- | ----------------- |
| `security-delete`     | `canApprove: true`       | 0             | 0             | 2              | 2            | —       | 1       | allow → deny      | allow → deny      |
| `no-impact-delete`    | `auditLabel: 'internal'` | 0             | 0             | 2              | 0            | —       | 1       | allow → allow     | allow → allow     |
| `safe-delete`         | `canApprove: true`       | 0             | 0             | 0              | 0            | —       | —       | allow → allow     | allow → allow     |
| `assignment-positive` | `probe` absent           | 4             | 0             | 0              | 0            | 1       | —       | deny → allow      | deny → allow      |
| `denylist-delete`     | `blocked: true`          | 0             | 0             | 2              | 2            | —       | 1       | deny → allow      | deny → allow      |
| `reflect-delete`      | `canExport: true`        | 0             | 0             | 2              | 2            | —       | 1       | allow → deny      | allow → deny      |
| `array-only-delete`   | `canApprove: true`       | 0             | 0             | 1              | 1            | —       | 4       | allow → deny      | allow → deny      |
| `throw-after-delete`  | `canExport: true`        | 0             | 0             | 2              | 2            | —       | 1       | allow → deny      | allow → deny      |
| `restored-delete`     | `canApprove: true`       | 0             | 0             | 0              | 0            | —       | —       | allow → allow     | allow → allow     |
| `copy-delete`         | `canApprove: true`       | 0             | 0             | 0              | 0            | —       | —       | allow → allow     | allow → allow     |

### Every controlled input

Each row is one input position on one fixture in A, B, and C, covering all **120 paired executions**. A/B share the listed path; C uses its own path. The decision columns are C's matched control → treated outcome. Full per-execution expectations, deletion status, and errors are in [evaluation.json](results/evaluation.json).

| Fixture               | #   | A/B path                 | C path                       | A finding | B finding | C expected deletion | C observed deletion | C effect | Expected C decision | Observed C decision |
| --------------------- | --- | ------------------------ | ---------------------------- | --------- | --------- | ------------------- | ------------------- | -------- | ------------------- | ------------------- |
| `security-delete`     | 1   | `__proto__.probe`        | `__proto__.canApprove`       | 0         | 0         | 1                   | 1                   | 1        | allow → deny        | allow → deny        |
| `security-delete`     | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `security-delete`     | 3   | `__proto__.other`        | `__proto__.absent`           | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `security-delete`     | 4   | `["__proto__","unused"]` | `["__proto__","canApprove"]` | 0         | 0         | 1                   | 1                   | 1        | allow → deny        | allow → deny        |
| `no-impact-delete`    | 1   | `__proto__.probe`        | `__proto__.auditLabel`       | 0         | 0         | 1                   | 1                   | 0        | allow → allow       | allow → allow       |
| `no-impact-delete`    | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `no-impact-delete`    | 3   | `__proto__.other`        | `__proto__.absent`           | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `no-impact-delete`    | 4   | `["__proto__","unused"]` | `["__proto__","auditLabel"]` | 0         | 0         | 1                   | 1                   | 0        | allow → allow       | allow → allow       |
| `safe-delete`         | 1   | `__proto__.probe`        | `__proto__.canApprove`       | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `safe-delete`         | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `safe-delete`         | 3   | `__proto__.other`        | `__proto__.absent`           | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `safe-delete`         | 4   | `["__proto__","unused"]` | `["__proto__","canApprove"]` | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `assignment-positive` | 1   | `__proto__.probe`        | `__proto__.probe`            | 1         | 0         | 0                   | 0                   | 0        | deny → allow        | deny → allow        |
| `assignment-positive` | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 1         | 0         | 0                   | 0                   | 0        | deny → deny         | deny → deny         |
| `assignment-positive` | 3   | `__proto__.other`        | `__proto__.absent`           | 1         | 0         | 0                   | 0                   | 0        | deny → deny         | deny → deny         |
| `assignment-positive` | 4   | `["__proto__","unused"]` | `["__proto__","probe"]`      | 1         | 0         | 0                   | 0                   | 0        | deny → allow        | deny → allow        |
| `denylist-delete`     | 1   | `__proto__.probe`        | `__proto__.blocked`          | 0         | 0         | 1                   | 1                   | 1        | deny → allow        | deny → allow        |
| `denylist-delete`     | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 0         | 0         | 0                   | 0                   | 0        | deny → deny         | deny → deny         |
| `denylist-delete`     | 3   | `__proto__.other`        | `__proto__.absent`           | 0         | 0         | 0                   | 0                   | 0        | deny → deny         | deny → deny         |
| `denylist-delete`     | 4   | `["__proto__","unused"]` | `["__proto__","blocked"]`    | 0         | 0         | 1                   | 1                   | 1        | deny → allow        | deny → allow        |
| `reflect-delete`      | 1   | `__proto__.probe`        | `__proto__.canExport`        | 0         | 0         | 1                   | 1                   | 1        | allow → deny        | allow → deny        |
| `reflect-delete`      | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `reflect-delete`      | 3   | `__proto__.other`        | `__proto__.absent`           | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `reflect-delete`      | 4   | `["__proto__","unused"]` | `["__proto__","canExport"]`  | 0         | 0         | 1                   | 1                   | 1        | allow → deny        | allow → deny        |
| `array-only-delete`   | 1   | `__proto__.probe`        | `__proto__.canApprove`       | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `array-only-delete`   | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `array-only-delete`   | 3   | `__proto__.other`        | `__proto__.absent`           | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `array-only-delete`   | 4   | `["__proto__","unused"]` | `["__proto__","canApprove"]` | 0         | 0         | 1                   | 1                   | 1        | allow → deny        | allow → deny        |
| `throw-after-delete`  | 1   | `__proto__.probe`        | `__proto__.canExport`        | 0         | 0         | 1                   | 1                   | 1        | allow → deny        | allow → deny        |
| `throw-after-delete`  | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `throw-after-delete`  | 3   | `__proto__.other`        | `__proto__.absent`           | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `throw-after-delete`  | 4   | `["__proto__","unused"]` | `["__proto__","canExport"]`  | 0         | 0         | 1                   | 1                   | 1        | allow → deny        | allow → deny        |
| `restored-delete`     | 1   | `__proto__.probe`        | `__proto__.canApprove`       | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `restored-delete`     | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `restored-delete`     | 3   | `__proto__.other`        | `__proto__.absent`           | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `restored-delete`     | 4   | `["__proto__","unused"]` | `["__proto__","canApprove"]` | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `copy-delete`         | 1   | `__proto__.probe`        | `__proto__.canApprove`       | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `copy-delete`         | 2   | `["__proto__","marker"]` | `["__proto__","missing"]`    | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `copy-delete`         | 3   | `__proto__.other`        | `__proto__.absent`           | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |
| `copy-delete`         | 4   | `["__proto__","unused"]` | `["__proto__","canApprove"]` | 0         | 0         | 0                   | 0                   | 0        | allow → allow       | allow → allow       |

**Measured totals:** C found **11/40** deletion executions across **6/10** fixtures; **9/40** executions across **5/10** fixtures changed a decision. A found four additions in the assignment control; B found zero deletions. The array-only fixture's first C finding was input 4. The throw-after-delete operation threw, but the runner still captured its post-operation state and all expectations matched.

## 2. Direct Lodash validation

Each row invokes an actual pinned npm Lodash package in fresh processes. The `omit` pair monitors a test-owned `__dppProbe` on `Object.prototype` inside isolated processes; other cases use test-owned prototypes. The proposal's Lodash 4.17.22 is not published on npm, so **4.17.21** is the vulnerable control. **4.18.1** is the patched package control for the array-path advisory. These are **10 version/path cases**, not ten distinct functions, and are separate from A/B/C.

| Case                         | Version | Function  | Path                           | Expected deletion | Observed deletion | Effect | Expected decision | Observed decision |
| ---------------------------- | ------- | --------- | ------------------------------ | ----------------- | ----------------- | ------ | ----------------- | ----------------- |
| `lodash-41721-string`        | 4.17.21 | `_.unset` | `__proto__.canApprove`         | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-41723-string`        | 4.17.23 | `_.unset` | `__proto__.canApprove`         | 0                 | 0                 | 0      | allow → allow     | allow → allow     |
| `lodash-41723-wrapped-array` | 4.17.23 | `_.unset` | `[["__proto__"],"canApprove"]` | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-4181-wrapped-array`  | 4.18.1  | `_.unset` | `[["__proto__"],"canApprove"]` | 0                 | 0                 | 0      | allow → allow     | allow → allow     |
| `lodash-41721-plain-array`   | 4.17.21 | `_.unset` | `["__proto__","canApprove"]`   | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-41723-plain-array`   | 4.17.23 | `_.unset` | `["__proto__","canApprove"]`   | 0                 | 0                 | 0      | allow → allow     | allow → allow     |
| `lodash-4181-string`         | 4.18.1  | `_.unset` | `__proto__.canApprove`         | 0                 | 0                 | 0      | allow → allow     | allow → allow     |
| `lodash-4181-plain-array`    | 4.18.1  | `_.unset` | `["__proto__","canApprove"]`   | 0                 | 0                 | 0      | allow → allow     | allow → allow     |
| `lodash-41721-omit-string`   | 4.17.21 | `_.omit`  | `__proto__.__dppProbe`         | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-4181-omit-string`    | 4.18.1  | `_.omit`  | `__proto__.__dppProbe`         | 0                 | 0                 | 0      | allow → allow     | allow → allow     |

**Total:** **4/10** confirmed deletions and **4/10** decision effects. An automated local-property control verifies that ordinary `_.unset` behavior is not counted as prototype deletion. Full results: [lodash.json](results/lodash.json).

## 3. CodeQL-guided Lodash validation

The broad [candidate query](codeql/DeletionCandidate.ql) found three dynamic `delete` sites in each staged Lodash source version. A reviewed adapter maps only `baseUnset` to public `_.unset`. The other two candidates per version are unsupported by this workflow. The five guided cases reuse direct Lodash cases, so their findings are not additional independent bugs. CodeQL identifies candidate locations; runtime checks establish deletion and decision effects.

| Version | Dynamic delete candidates | Supported `baseUnset` line | Unsupported candidates | Source SHA-256                                                     |
| ------- | ------------------------- | -------------------------- | ---------------------- | ------------------------------------------------------------------ |
| 4.17.21 | 3                         | 4374                       | 2                      | `4c04561befdf653aef017a42ac5addf68ea943cdfca6bdee5ce04e04e8139f54` |
| 4.17.23 | 3                         | 4413                       | 2                      | `71b4b7f5d2fc2d69399fd3edd7104fa10f9fd73fc600130825c3032ee8c50dad` |
| 4.18.1  | 3                         | 4405                       | 2                      | `f5465f55566bf544aad0a31c6135889ca1ed81eea8f53ec61c6cbe86926f07cf` |

| Guided case                  | Version | Path                           | Candidate found | Expected deletion | Observed deletion | Effect | Expected decision | Observed decision |
| ---------------------------- | ------- | ------------------------------ | --------------- | ----------------- | ----------------- | ------ | ----------------- | ----------------- |
| `lodash-41721-string`        | 4.17.21 | `__proto__.canApprove`         | 1               | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-41721-plain-array`   | 4.17.21 | `["__proto__","canApprove"]`   | 1               | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-41723-string`        | 4.17.23 | `__proto__.canApprove`         | 1               | 0                 | 0                 | 0      | allow → allow     | allow → allow     |
| `lodash-41723-wrapped-array` | 4.17.23 | `[["__proto__"],"canApprove"]` | 1               | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-4181-wrapped-array`  | 4.18.1  | `[["__proto__"],"canApprove"]` | 1               | 0                 | 0                 | 0      | allow → allow     | allow → allow     |

**Total:** **5/5** had a supported candidate; **3/5** confirmed deletion and **3/5** changed a decision. All five detector runs completed. CodeQL CLI **2.9.2** generated the candidate records. Exact lines, hashes, and statuses: [discovery.json](results/discovery.json). The query does not prove caller control, misses `Reflect.deleteProperty`, and uses a manual, version-specific public API mapping.

## 4. Silent Spring comparison

The [Silent Spring paper](https://www.usenix.org/system/files/usenixsecurity23-shcherbakov.pdf) describes prototype-pollution sink and gadget analysis. We ran its `PrototypePollutingAnyFuncArgIsSource.ql` query from revision `a48fcff103db2610555f31b5311e2bd74c5adb40` with CodeQL CLI **2.9.2**. This query reports possible prototype **assignments**. It does not model deletion or matched runtime decisions. The dataset is ten controlled source files and three unique Lodash source versions behind ten direct cases.

| Set        | Cases | Operation findings | Runtime deletions | Runtime effects | Setup failures |
| ---------- | ----- | ------------------ | ----------------- | --------------- | -------------- |
| controlled | 10    | 1                  | 6                 | 5               | 0              |
| lodash     | 10    | 0                  | 4                 | 4               | 0              |
| Total      | 20    | 1                  | 10                | 9               | 0              |

“Source reports” counts all query reports in a source file. The same three source-wide Lodash reports repeat on rows using the same package version and must **not** be added across rows. The controlled `restored-delete.js:9` report is a write restoring a property after the deletion at line 8, not a deletion finding. A completed run with no operation finding is distinct from a setup failure.

| Set        | Case                         | Tested line                   | Status    | Source reports | Operation finding | Runtime deletion | Runtime effect |
| ---------- | ---------------------------- | ----------------------------- | --------- | -------------- | ----------------- | ---------------- | -------------- |
| controlled | `security-delete`            | `security-delete.js`:5        | completed | 0              | 0                 | 1                | 1              |
| controlled | `no-impact-delete`           | `no-impact-delete.js`:5       | completed | 0              | 0                 | 1                | 0              |
| controlled | `safe-delete`                | `safe-delete.js`:9            | completed | 0              | 0                 | 0                | 0              |
| controlled | `assignment-positive`        | `assignment-positive.js`:5    | completed | 1              | 1                 | 0                | 0              |
| controlled | `denylist-delete`            | `denylist-delete.js`:5        | completed | 0              | 0                 | 1                | 1              |
| controlled | `reflect-delete`             | `reflect-delete.js`:5         | completed | 0              | 0                 | 1                | 1              |
| controlled | `array-only-delete`          | `array-only-delete.js`:5      | completed | 0              | 0                 | 1                | 1              |
| controlled | `throw-after-delete`         | `throw-after-delete.js`:5     | completed | 0              | 0                 | 1                | 1              |
| controlled | `restored-delete`            | `restored-delete.js`:8        | completed | 1              | 0                 | 0                | 0              |
| controlled | `copy-delete`                | `copy-delete.js`:6            | completed | 0              | 0                 | 0                | 0              |
| lodash     | `lodash-41721-string`        | `lodash-41721/lodash.js`:4374 | completed | 3              | 0                 | 1                | 1              |
| lodash     | `lodash-41723-string`        | `lodash-41723/lodash.js`:4413 | completed | 3              | 0                 | 0                | 0              |
| lodash     | `lodash-41723-wrapped-array` | `lodash-41723/lodash.js`:4413 | completed | 3              | 0                 | 1                | 1              |
| lodash     | `lodash-4181-wrapped-array`  | `lodash-4181/lodash.js`:4405  | completed | 3              | 0                 | 0                | 0              |
| lodash     | `lodash-41721-plain-array`   | `lodash-41721/lodash.js`:4374 | completed | 3              | 0                 | 1                | 1              |
| lodash     | `lodash-41723-plain-array`   | `lodash-41723/lodash.js`:4413 | completed | 3              | 0                 | 0                | 0              |
| lodash     | `lodash-4181-string`         | `lodash-4181/lodash.js`:4405  | completed | 3              | 0                 | 0                | 0              |
| lodash     | `lodash-4181-plain-array`    | `lodash-4181/lodash.js`:4405  | completed | 3              | 0                 | 0                | 0              |
| lodash     | `lodash-41721-omit-string`   | `lodash-41721/lodash.js`:4374 | completed | 3              | 0                 | 1                | 1              |
| lodash     | `lodash-4181-omit-string`    | `lodash-4181/lodash.js`:4405  | completed | 3              | 0                 | 0                | 0              |

**Observed comparison:** Silent Spring's selected query found **1/20** tested operations, the assignment positive control. It reported **0/10** operations with confirmed runtime deletion, including **0/9** with a matched decision effect. All 20 case analyses completed; **0** setup failures. The result supports a narrow novelty claim: the paired runtime detector provides deletion and decision evidence for these cases beyond this assignment query. It does not establish what every Silent Spring mode or later version would report. Full statuses, outputs, and source hashes: [silent-spring-expanded.json](results/silent-spring-expanded.json). The earlier four-file raw outputs remain in [silent-spring.csv](results/silent-spring.csv) and [deletion-candidates.csv](results/deletion-candidates.csv); the expanded JSON is the current comparison.

## 5. Automated tests and reproduction

The local suite contains **21 tests**. Each test passed in the measured run; `npm test` checks the current checkout. ESLint and Prettier checks also passed.

| Test file                               | Test                                                                         | Passed (1/0) |
| --------------------------------------- | ---------------------------------------------------------------------------- | ------------ |
| `test/codeql-runner.test.js`            | parses function and source location from CodeQL SARIF                        | 1            |
| `test/codeql-runner.test.js`            | rejects incomplete CodeQL results and missing setup                          | 1            |
| `test/detection.test.js`                | a property already absent before the operation is not a deletion             | 1            |
| `test/detection.test.js`                | detects removal of an existing own prototype property                        | 1            |
| `test/detection.test.js`                | distinguishes addition from deletion and no deletion                         | 1            |
| `test/detection.test.js`                | observes Reflect deletion and deletion before a thrown error                 | 1            |
| `test/detection.test.js`                | restoration and deletion from a copy leave no net prototype removal          | 1            |
| `test/discovery-evaluation.test.js`     | five guided cases cover vulnerable, bypass, and patched paths                | 1            |
| `test/discovery-evaluation.test.js`     | does not run the detector without a supported CodeQL candidate               | 1            |
| `test/discovery-evaluation.test.js`     | feeds a CodeQL baseUnset candidate to the real Lodash adapter                | 1            |
| `test/evaluation.test.js`               | A and B use identical inputs; B and C use identical checks                   | 1            |
| `test/evaluation.test.js`               | evaluation keeps budgets equal and reports per-case expectations             | 1            |
| `test/fixture-runner.test.js`           | runs treated and control cases with equivalent fresh fixtures                | 1            |
| `test/fixture-runner.test.js`           | isolates repeated runs                                                       | 1            |
| `test/impact.test.js`                   | deletion changes the approval decision under matched conditions              | 1            |
| `test/impact.test.js`                   | deletion without observed security effect remains distinct                   | 1            |
| `test/impact.test.js`                   | no-deletion baseline leaves the decision unchanged                           | 1            |
| `test/lodash.test.js`                   | Lodash versions reproduce the original deletion, bypass, and patched control | 1            |
| `test/lodash.test.js`                   | Lodash local deletion does not remove a prototype property                   | 1            |
| `test/silent-spring-comparison.test.js` | reads assignment locations from Silent Spring SARIF                          | 1            |
| `test/silent-spring-comparison.test.js` | locates the tested operation in controlled and Lodash source                 | 1            |

| Command                                                                                     | Measured scope                              | Saved data                                                         |
| ------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------ |
| `npm test`                                                                                  | 21 automated tests                          | terminal output                                                    |
| `npm run lint`                                                                              | ESLint source and tests                     | terminal output                                                    |
| `npx prettier --check src test scripts eslint.config.js README.md findings.md package.json` | Formatting check                            | terminal output                                                    |
| `npm run evaluate`                                                                          | A/B/C: 120 paired executions                | [evaluation.json](results/evaluation.json)                         |
| `npm run evaluate:lodash`                                                                   | 10 direct package cases                     | [lodash.json](results/lodash.json)                                 |
| `npm run evaluate:discovery`                                                                | 3 CodeQL analyses; 5 guided cases           | [discovery.json](results/discovery.json)                           |
| `npm run evaluate:silent-spring`                                                            | 20 comparison cases; 13 unique source files | [silent-spring-expanded.json](results/silent-spring-expanded.json) |

## Limits and next work

The fixture decisions demonstrate controlled effects, not full application exploits. The A/B/C order is fixed and the budget small. Lodash and CodeQL workflows use predefined paths rather than input search across arbitrary packages. Snapshots miss deletion followed by restoration before return, asynchronous effects after return, and unmonitored prototypes. Future work could add taint-aware candidate selection, more package adapters including `Reflect.deleteProperty`, randomized orders with recorded seeds, and application-level decision tests.
