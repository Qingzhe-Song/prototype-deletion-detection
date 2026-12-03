# CodeQL-guided Lodash evaluation

This is a third test category. It leaves the controlled A/B/C and direct Lodash workflows unchanged.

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

If CodeQL is elsewhere, set `CODEQL_BIN` to its executable and `CODEQL_SEARCH_PATH` to the JavaScript library root. The script stages `node_modules/lodash-41721/lodash.js` under `.work/discovery/lodash-41721/source`, creates a fresh CodeQL JavaScript database, runs `codeql/DeletionCandidate.ql` with SARIF output, and saves [discovery.json](discovery.json). Generated databases and the cloned tools remain ignored under `.work/`.

## Measured outcome

CodeQL 2.9.2 processed Lodash 4.17.21 source SHA-256 `4c04561befdf653aef017a42ac5addf68ea943cdfca6bdee5ce04e04e8139f54` and reported three dynamic delete sites. The supported `baseUnset` site is at `lodash.js:4374`. Lodash's public `unset` function calls `baseUnset`; the workflow maps that reviewed internal candidate to the existing `lodash-41721-string` adapter. The two other CodeQL candidates, `hashDelete` and `getRawTag`, have no adapter in this project and are recorded as unsupported.

The selected adapter then ran `_.unset` with `__proto__.canApprove` in fresh control and treated processes. The test-owned prototype had `canApprove` before the call and lacked it afterward. The expected and observed decisions were `allow` without deletion and `deny` with deletion. The detector was executed because CodeQL returned the supported candidate; a missing candidate stops before runtime testing. CodeQL's broad result alone is not a confirmed vulnerability.

## Interpretation limits

- The query finds dynamic deletion syntax; it does not prove caller control.
- The `baseUnset` to `_.unset` mapping is reviewed and version-specific.
- Unmatched candidates were not classified as safe or vulnerable.
- This run mutates a test-owned prototype, not a built-in prototype.
- The attack path is predefined, so this does not measure input search.
- A CodeQL setup failure aborts the workflow rather than counting as no finding.
