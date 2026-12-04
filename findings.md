# Findings

Measured on **2026-12-04** using Node.js **v24.12.0**. Use the commands in [README.md](README.md) to regenerate JSON and CSV data in [results/](results/). Every completed runtime case met its predefined expectation; skipped cases are identified separately.

## How to read the numbers

A **confirmed deletion** means a property owned by the monitored prototype before the operation was absent afterward. A **security effect** means that a matched control and treated run made different fixture decisions and the treated run confirmed a deletion. Each paired execution launches one fresh control and one fresh treated process. A **1** means yes; **0** means no. These fixture decisions demonstrate specific effects under controlled conditions, not full application exploits.

The published [Lodash deletion advisory](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) and [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) motivate the cases. This project reproduces selected behavior and does not claim a new Lodash vulnerability.

## Main evaluation: four comparisons

The same controlled fixture files are used for both tools. The five CodeQL-guided Lodash paths are also present in the Silent Spring Lodash set. Silent Spring additionally covers five direct Lodash paths. CodeQL supplies a source candidate to our runtime detector; the runtime result separately establishes deletion and a matched decision effect. Silent Spring is evaluated at the tested operation using its documented assignment query. A **source-wide report** elsewhere in a file is not counted as an operation finding.

| Experiment                                | Source/cases                                        | What is measured                                              |
| ----------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| 1. Our CodeQL-guided detector, controlled | 10 fixtures                                         | Candidate at operation → runtime deletion → decision effect   |
| 2. Our CodeQL-guided detector, Lodash     | 5 version/path cases                                | Candidate at `baseUnset` → runtime deletion → decision effect |
| 3. Silent Spring, controlled              | Same 10 fixtures                                    | Assignment-query report at tested operation                   |
| 4. Silent Spring, Lodash                  | 10 version/path cases, including the 5 guided cases | Assignment-query report at tested operation                   |

### 1. CodeQL-guided detector on controlled functions

`npm run evaluate:discovery` runs [our dynamic-delete candidate query](codeql/DeletionCandidate.ql) over all ten controlled source files, matches each candidate to the tested operation's file and line, then calls the runtime detector with the fixture's predefined path. A missing candidate skips the runtime detector and is recorded as **no operation candidate**. The assignment fixture is an intentional positive control for Silent Spring and is outside this deletion query's target. Candidate presence alone does not establish a vulnerability.

| Fixture               | Test path                    | Line | Candidate | Status                      | Deletion | Effect | Expected decision | Observed decision |
| --------------------- | ---------------------------- | ---- | --------- | --------------------------- | -------- | ------ | ----------------- | ----------------- |
| `security-delete`     | `__proto__.canApprove`       | 5    | 1         | completed                   | 1        | 1      | allow → deny      | allow → deny      |
| `no-impact-delete`    | `__proto__.auditLabel`       | 5    | 1         | completed                   | 1        | 0      | allow → allow     | allow → allow     |
| `safe-delete`         | `__proto__.canApprove`       | 9    | 1         | completed                   | 0        | 0      | allow → allow     | allow → allow     |
| `assignment-positive` | `__proto__.probe`            | 5    | 0         | assignment-positive-control | —        | —      | deny → allow      | —                 |
| `denylist-delete`     | `__proto__.blocked`          | 5    | 1         | completed                   | 1        | 1      | deny → allow      | deny → allow      |
| `reflect-delete`      | `__proto__.canExport`        | 5    | 0         | no-operation-candidate      | —        | —      | allow → deny      | —                 |
| `array-only-delete`   | `["__proto__","canApprove"]` | 5    | 1         | completed                   | 1        | 1      | allow → deny      | allow → deny      |
| `throw-after-delete`  | `__proto__.canExport`        | 5    | 1         | completed                   | 1        | 1      | allow → deny      | allow → deny      |
| `restored-delete`     | `__proto__.canApprove`       | 8    | 1         | completed                   | 0        | 0      | allow → allow     | allow → allow     |
| `copy-delete`         | `__proto__.canApprove`       | 6    | 1         | completed                   | 0        | 0      | allow → allow     | allow → allow     |

**Measured:** **8/9** deletion fixtures had a CodeQL candidate; the tenth fixture is the assignment control. The detector ran on eight fixtures and confirmed **5/8** deletions and **4/8** decision effects, reaching **4/5** controlled fixtures known to change a decision after deletion. The query did not select `Reflect.deleteProperty` in `reflect-delete`, even though direct runtime testing confirms that deletion and its effect. The three candidate-positive negative controls (`safe-delete`, `restored-delete`, `copy-delete`) had no net prototype removal. No setup failures occurred. Exact candidate records and source hashes are in [discovery.json](results/discovery.json).

### 2. CodeQL-guided detector on Lodash

The same command scans three pinned Lodash sources. It found **three dynamic-delete sites per version**. A reviewed adapter maps `baseUnset` to public `_.unset`; the other two sites in each version remain unsupported. All five guided cases had a candidate at `baseUnset` and ran in matched fresh processes. These five cases are a subset of the ten direct Lodash paths below, so they are not independent bugs.

| Version | Candidates | Supported `baseUnset` line | Unsupported sites |
| ------- | ---------- | -------------------------- | ----------------- |
| 4.17.21 | 3          | 4374                       | 2                 |
| 4.17.23 | 3          | 4413                       | 2                 |
| 4.18.1  | 3          | 4405                       | 2                 |

| Case                         | Version | Path                           | Candidate | Expected deletion | Observed deletion | Effect | Expected decision | Observed decision |
| ---------------------------- | ------- | ------------------------------ | --------- | ----------------- | ----------------- | ------ | ----------------- | ----------------- |
| `lodash-41721-string`        | 4.17.21 | `__proto__.canApprove`         | 1         | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-41721-plain-array`   | 4.17.21 | `["__proto__","canApprove"]`   | 1         | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-41723-string`        | 4.17.23 | `__proto__.canApprove`         | 1         | 0                 | 0                 | 0      | allow → allow     | allow → allow     |
| `lodash-41723-wrapped-array` | 4.17.23 | `[["__proto__"],"canApprove"]` | 1         | 1                 | 1                 | 1      | allow → deny      | allow → deny      |
| `lodash-4181-wrapped-array`  | 4.18.1  | `[["__proto__"],"canApprove"]` | 1         | 0                 | 0                 | 0      | allow → allow     | allow → allow     |

**Measured:** **5/5** supported candidates, **3/5** confirmed deletions, and **3/5** matched decision effects. Two paths did not delete the monitored property. CodeQL CLI **2.9.2**, source hashes, candidate lines, and actual outputs are saved in [discovery.json](results/discovery.json).

### 3. Silent Spring on controlled functions

We ran Silent Spring revision `a48fcff103db2610555f31b5311e2bd74c5adb40` with CodeQL CLI **2.9.2** and query `PrototypePollutingAnyFuncArgIsSource.ql`. Its assignment-positive fixture is a working positive control. “Runtime deletion/effect” below is the matched reference behavior of the same fixture, measured separately; Silent Spring itself does not execute the fixture or check the decision.

| Fixture               | Query status | Source reports | Operation finding | Runtime deletion | Runtime effect | Expected decision | Observed decision |
| --------------------- | ------------ | -------------- | ----------------- | ---------------- | -------------- | ----------------- | ----------------- |
| `security-delete`     | completed    | 0              | 0                 | 1                | 1              | allow → deny      | allow → deny      |
| `no-impact-delete`    | completed    | 0              | 0                 | 1                | 0              | allow → allow     | allow → allow     |
| `safe-delete`         | completed    | 0              | 0                 | 0                | 0              | allow → allow     | allow → allow     |
| `assignment-positive` | completed    | 1              | 1                 | 0                | 0              | deny → allow      | deny → allow      |
| `denylist-delete`     | completed    | 0              | 0                 | 1                | 1              | deny → allow      | deny → allow      |
| `reflect-delete`      | completed    | 0              | 0                 | 1                | 1              | allow → deny      | allow → deny      |
| `array-only-delete`   | completed    | 0              | 0                 | 1                | 1              | allow → deny      | allow → deny      |
| `throw-after-delete`  | completed    | 0              | 0                 | 1                | 1              | allow → deny      | allow → deny      |
| `restored-delete`     | completed    | 1              | 0                 | 0                | 0              | allow → allow     | allow → allow     |
| `copy-delete`         | completed    | 0              | 0                 | 0                | 0              | allow → allow     | allow → allow     |

**Measured:** **1/10** tested operations had a query finding: the assignment control. The query had **0/6** findings at operations whose matched runtime run deleted a prototype property, including **0/5** whose decision changed. The `restored-delete.js:9` source-wide report points to a restoration write after the tested delete at line 8, so its operation-finding value is 0. All ten sources were analyzed successfully; no setup failures.

### 4. Silent Spring on Lodash

The query analyzed each of the three unique Lodash version sources once. Each source produced **three assignment reports elsewhere in the file**, none at the tested `baseUnset` deletion. Source-report counts repeat on every path using a version and must not be summed across rows. “Guided case” marks the five exact paths also used in experiment 2.

| Case                         | Version | Guided case | Query status | Source reports | Operation finding | Runtime deletion | Runtime effect | Expected decision | Observed decision |
| ---------------------------- | ------- | ----------- | ------------ | -------------- | ----------------- | ---------------- | -------------- | ----------------- | ----------------- |
| `lodash-41721-string`        | 4.17.21 | 1           | completed    | 3              | 0                 | 1                | 1              | allow → deny      | allow → deny      |
| `lodash-41723-string`        | 4.17.23 | 1           | completed    | 3              | 0                 | 0                | 0              | allow → allow     | allow → allow     |
| `lodash-41723-wrapped-array` | 4.17.23 | 1           | completed    | 3              | 0                 | 1                | 1              | allow → deny      | allow → deny      |
| `lodash-4181-wrapped-array`  | 4.18.1  | 1           | completed    | 3              | 0                 | 0                | 0              | allow → allow     | allow → allow     |
| `lodash-41721-plain-array`   | 4.17.21 | 1           | completed    | 3              | 0                 | 1                | 1              | allow → deny      | allow → deny      |
| `lodash-41723-plain-array`   | 4.17.23 | 0           | completed    | 3              | 0                 | 0                | 0              | allow → allow     | allow → allow     |
| `lodash-4181-string`         | 4.18.1  | 0           | completed    | 3              | 0                 | 0                | 0              | allow → allow     | allow → allow     |
| `lodash-4181-plain-array`    | 4.18.1  | 0           | completed    | 3              | 0                 | 0                | 0              | allow → allow     | allow → allow     |
| `lodash-41721-omit-string`   | 4.17.21 | 0           | completed    | 3              | 0                 | 1                | 1              | allow → deny      | allow → deny      |
| `lodash-4181-omit-string`    | 4.18.1  | 0           | completed    | 3              | 0                 | 0                | 0              | allow → allow     | allow → allow     |

**Measured:** **0/10** operation findings, while matched runtime runs confirmed **4/10** deletions and **4/10** decision effects. On the five cases shared with the guided workflow, Silent Spring had **0/5** operation findings while our runtime detector confirmed **3/5** deletions and effects. All analyses completed with **0** setup failures. Full query output, source hashes, and case statuses are in [silent-spring-expanded.json](results/silent-spring-expanded.json). The earlier four-file raw query outputs remain in [silent-spring.csv](results/silent-spring.csv) and [deletion-candidates.csv](results/deletion-candidates.csv).

**Interpretation:** The selected Silent Spring query models possible prototype assignments. Tested deletions are outside that assignment sink model. Our workflow supplies runtime deletion and matched decision evidence for the cases it reaches. This supports a claim about these sources and this query, not every Silent Spring mode or later version. Our candidate query also misses one real deletion case (`Reflect.deleteProperty`), so the CodeQL-guided pipeline has a measured coverage limit.

## Supporting experiments

The four comparisons above answer the main deletion question. A/B/C retains the proposal's controlled ablation, and direct Lodash runs cover five additional package paths outside the five CodeQL-guided cases.

### A/B/C input and check ablation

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

#### Per-fixture totals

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

<details>
<summary>Every controlled input (120 paired executions)</summary>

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

</details>

**Measured totals:** C found **11/40** deletion executions across **6/10** fixtures; **9/40** executions across **5/10** fixtures changed a decision. A found four additions in the assignment control; B found zero deletions. The array-only fixture's first C finding was input 4. The throw-after-delete operation threw, but the runner still captured its post-operation state and all expectations matched.

### All ten direct Lodash paths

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

## Automated tests and reproduction

The local suite contains **23 tests**. Each passed in the measured run. ESLint and Prettier checks passed. The CodeQL and Silent Spring analyses also completed without setup failures.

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
| `test/discovery-evaluation.test.js`     | controlled discovery does not run without an operation candidate             | 1            |
| `test/discovery-evaluation.test.js`     | controlled CodeQL candidate reaches runtime deletion and impact checks       | 1            |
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

| Command                                                                                     | Measured scope                               | Saved data                                                         |
| ------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------ |
| `npm test`                                                                                  | 23 automated tests                           | terminal output                                                    |
| `npm run lint`                                                                              | ESLint source and tests                      | terminal output                                                    |
| `npx prettier --check src test scripts eslint.config.js README.md findings.md package.json` | Formatting check                             | terminal output                                                    |
| `npm run evaluate:discovery`                                                                | 10 controlled + 5 Lodash CodeQL-guided cases | [discovery.json](results/discovery.json)                           |
| `npm run evaluate:silent-spring`                                                            | 10 controlled + 10 Lodash cases              | [silent-spring-expanded.json](results/silent-spring-expanded.json) |
| `npm run evaluate`                                                                          | A/B/C: 120 paired executions                 | [evaluation.json](results/evaluation.json)                         |
| `npm run evaluate:lodash`                                                                   | 10 direct Lodash paths                       | [lodash.json](results/lodash.json)                                 |

## Limits and next work

The fixture decisions demonstrate controlled effects, not complete application exploits. The candidate query recognizes dynamic `delete` syntax but misses `Reflect.deleteProperty`, and the Lodash `baseUnset` adapter is reviewed manually for pinned versions. All paths are predefined; this does not measure automated input search over arbitrary packages. A/B/C has a small fixed-order budget. Runtime snapshots miss deletion followed by restoration before return, asynchronous effects after return, and unmonitored prototypes. Future work could add taint-aware candidate selection, broader deletion syntax, more package adapters, randomized input orders with recorded seeds, and application-level decisions.
