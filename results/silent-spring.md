# Silent Spring comparison record

This is the original four-fixture record. The expanded 20-case run is in [silent-spring-expanded.md](silent-spring-expanded.md) and [silent-spring-expanded.json](silent-spring-expanded.json).

Recorded 2026-12-03. The local detector, impact checks, and A/B/C workflow passed `npm test`, `npm run lint`, and `npm run evaluate` before this comparison began.

## Versions and configuration

- Node.js: v24.12.0; package engine: 24.x.
- Silent Spring source: `KTH-LangSec/silent-spring` at `a48fcff103db2610555f31b5311e2bd74c5adb40`.
- Silent Spring CodeQL library submodule: `f857675214f3a1a6ba79448c51544f2cfbd6a1b0`.
- CodeQL CLI: 2.9.2, the version specified by Silent Spring's README.
- Silent Spring query: `codeql/js-queries/PrototypePollutingAnyFuncArgIsSource.ql` (any function parameter as source; assignment sink).
- Dataset: the four JavaScript files in `test/fixtures/`, with `test/fixtures` as the CodeQL database source root. No packages or generated outputs were indexed.
- This record predates the expansion to ten controlled fixtures.
- Its raw CSV contains only the original assignment result.
- The expanded comparison also analyzes the Lodash package sources.
- Use the expanded JSON for current per-case counts.
- Our query: `codeql/DeletionCandidate.ql`, a broad dynamic-delete candidate query. It does not claim taint reachability.

## Reproduction commands

Run these from the repository root after `npm ci`, `npm test`, and `npm run evaluate`:

```sh
mkdir -p .work
git clone --depth 1 https://github.com/KTH-LangSec/silent-spring.git .work/silent-spring
git -C .work/silent-spring checkout a48fcff103db2610555f31b5311e2bd74c5adb40
git -C .work/silent-spring submodule update --init --depth 1 codeql/ql
curl -L --fail https://github.com/github/codeql-cli-binaries/releases/download/v2.9.2/codeql-linux64.zip -o .work/codeql-linux64.zip
unzip -q .work/codeql-linux64.zip -d .work
.work/codeql/codeql database create .work/silent-fixtures-db --language=javascript --source-root=test/fixtures --overwrite
.work/codeql/codeql database analyze .work/silent-fixtures-db .work/silent-spring/codeql/js-queries/PrototypePollutingAnyFuncArgIsSource.ql --search-path=.work/silent-spring/codeql/ql --format=csv --output=.work/silent-spring-results.csv --threads=2 --ram=4096 --rerun
.work/codeql/codeql database analyze .work/silent-fixtures-db codeql/DeletionCandidate.ql --search-path=.work/silent-spring/codeql/ql --format=csv --output=.work/deletion-candidates.csv --threads=2 --ram=4096 --rerun
```

The measured raw outputs were copied to `results/silent-spring.csv` and `results/deletion-candidates.csv`. The query output paths are relative to `test/fixtures`.

## Actual output and interpretation

Silent Spring returned **one row**, for `assignment-positive.js:5`, the dynamic property assignment. It returned **zero rows** for `security-delete.js`, `no-impact-delete.js`, and `safe-delete.js`. CodeQL created the database and analyzed all four files successfully, so these are completed runs with no finding. The deletion files are outside the query's assignment sink model. No fixture failed setup; no fixture file was omitted from extraction.

Our candidate query returned **three rows**, the dynamic delete statements in `security-delete.js:5`, `no-impact-delete.js:5`, and `safe-delete.js:9`. The safe case shows why a source-level candidate needs runtime confirmation. In the matched runtime evaluation, only the first two delete fixtures lost prototype properties, and only `security-delete` changed its approval decision. This is evidence for this small set of fixtures and the selected Silent Spring query, not a general claim about all Silent Spring modes.
