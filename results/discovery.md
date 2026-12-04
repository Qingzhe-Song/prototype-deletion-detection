# CodeQL-guided Lodash evaluation

This is the third test category. It evaluates five Lodash version/path cases while the controlled A/B/C and direct Lodash workflows remain separate.

## Setup and command

Install npm dependencies with `npm ci`. The workflow uses CodeQL CLI 2.9.2 and its pinned JavaScript libraries. From the repository root, on Linux:

```sh
mkdir -p .work
git clone --depth 1 https://github.com/KTH-LangSec/silent-spring.git .work/silent-spring
git -C .work/silent-spring checkout a48fcff103db2610555f31b5311e2bd74c5adb40
git -C .work/silent-spring submodule update --init --depth 1 codeql/ql
curl -L --fail https://github.com/github/codeql-cli-binaries/releases/download/v2.9.2/codeql-linux64.zip -o .work/codeql-linux64.zip
unzip -q .work/codeql-linux64.zip -d .work
npm run evaluate:discovery
```

If CodeQL is elsewhere, set `CODEQL_BIN` to its executable and `CODEQL_SEARCH_PATH` to the JavaScript library root. The script stages Lodash 4.17.21, 4.17.23, and 4.18.1 source under `.work/discovery/`, creates a fresh CodeQL JavaScript database for each unique version, runs `codeql/DeletionCandidate.ql` with SARIF output, and saves [discovery.json](discovery.json). Generated databases and the cloned tools remain ignored under `.work/`.

## Measured outcome

CodeQL 2.9.2 reported three dynamic delete sites in each version, including `baseUnset`. Lodash's public `unset` function calls `baseUnset`; the workflow maps that reviewed internal candidate to supported public adapters. The two other candidate functions, `hashDelete` and `getRawTag`, have no adapter in this project and are recorded as unsupported. Exact source hashes and candidate lines for each version are in [discovery.json](discovery.json).

| Version | Path                            | Observed deletion | Matched decision  |
| ------- | ------------------------------- | ----------------- | ----------------- |
| 4.17.21 | `__proto__.canApprove`          | Yes               | `allow` → `deny`  |
| 4.17.21 | `['__proto__', 'canApprove']`   | Yes               | `allow` → `deny`  |
| 4.17.23 | `__proto__.canApprove`          | No                | `allow` → `allow` |
| 4.17.23 | `[['__proto__'], 'canApprove']` | Yes               | `allow` → `deny`  |
| 4.18.1  | `[['__proto__'], 'canApprove']` | No                | `allow` → `allow` |

Each detector run used fresh control and treated processes. CodeQL returned the supported candidate for all three versions, while runtime checking separated three deletions from two no-deletion cases. A missing supported candidate stops before runtime testing. CodeQL's broad result alone is not a confirmed vulnerability.

## Interpretation limits

- The query finds dynamic deletion syntax; it does not prove caller control.
- The `baseUnset` to `_.unset` mapping is reviewed for these pinned versions.
- Unmatched candidates were not classified as safe or vulnerable.
- This run mutates a test-owned prototype, not a built-in prototype.
- The attack path is predefined, so this does not measure input search.
- A CodeQL setup failure aborts the workflow rather than counting as no finding.
