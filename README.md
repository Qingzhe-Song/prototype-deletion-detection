# Detecting deletion-based prototype pollution

## Research goal

This project asks whether a runtime detector can confirm **prototype property deletion** in ten controlled JavaScript functions with distinct deletion patterns and selected vulnerable Lodash paths, and how a CodeQL-guided workflow compares with Silent Spring's assignment query on the same cases. Five separate controlled functions test for false-positive deletion reports. Matched control and treated runs also record whether deletion changes a security-relevant decision. The supporting experiment compares injection-oriented inputs with an addition check (A), injection-oriented inputs with a deletion check (B), and four deletion-triggering paths per function with a deletion check (C).

A local consequence demo shows why a removal can matter: vulnerable Lodash removes an inherited block flag, changing the app's actual `/restricted` page from **HTTP 403** to **HTTP 200**. The server uses a test-owned prototype.

Published [Lodash `_.unset`/`_.omit` advisories](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) and the [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) motivate the test cases. [findings.md](findings.md) contains the matched deletion comparison, separate false-positive results, supporting configuration experiment, and limitations.

## Setup and run

Use Node.js **24.x** and npm. From a fresh checkout:

```sh
npm ci
npm test
npm run lint
npm run evaluate:controlled
npm run evaluate:false-positives
npm run evaluate
npm run evaluate:lodash
npm run evaluate:lodash-controls
npm run evaluate:demo
```

These commands write the matching JSON files in `results/`, including `controlled-deletions.json`, `false-positives.json`, `evaluation.json`, `lodash.json`, `lodash-controls.json`, and `consequence-demo.json`. `npm run format` formats the source, tests, scripts, documentation, and package manifest. The pinned vulnerable Lodash versions are research dependencies and may be flagged by `npm audit`.

Controlled JavaScript cases are organized under [intended-deletion](test/fixtures/intended-deletion/), [false-positive](test/fixtures/false-positive/), and [control](test/fixtures/control/). The last folder contains Silent Spring's assignment positive control.

The implementation is grouped under `src/`: [detector](src/detector/) contains runtime checks, [fixtures](src/fixtures/) contains case catalogs and isolated execution, [evaluation](src/evaluation/) contains A/B/C and runtime result workflows, [analysis](src/analysis/) contains CodeQL and Silent Spring integration, and [consequence-demo](src/consequence-demo/) contains the local web app.

### Consequence demo

Run `npm run demo`, then open **http://127.0.0.1:3000**. Select **Open restricted page** to see HTTP 403. Return to the home page, select **Remove prototype property**, then select **Open restricted page** again to see HTTP 200 and demo-only content. Select **Reset prototype** to restore the block and repeat the sequence without restarting the server. The app uses basic HTML and Node's built-in HTTP server, binds only to localhost, and involves no real accounts or documents. Set `PORT` to another local port if needed; stop the server with Ctrl+C.

### CodeQL and Silent Spring setup

The CodeQL-guided workflow and Silent Spring comparison additionally require CodeQL CLI **2.9.2** and Silent Spring revision `a48fcff103db2610555f31b5311e2bd74c5adb40`. On Linux, run these commands from the repository root after `npm ci`:

```sh
mkdir -p .work
git clone https://github.com/KTH-LangSec/silent-spring.git .work/silent-spring
git -C .work/silent-spring checkout a48fcff103db2610555f31b5311e2bd74c5adb40
git -C .work/silent-spring submodule update --init codeql/ql
curl -L --fail https://github.com/github/codeql-cli-binaries/releases/download/v2.9.2/codeql-linux64.zip -o .work/codeql-linux64.zip
unzip -q .work/codeql-linux64.zip -d .work
printf '%s\n' '{"type":"commonjs"}' > .work/codeql/package.json
npm run evaluate:discovery
npm run evaluate:silent-spring
```

The `package.json` gives CodeQL 2.9.2's TypeScript extractor a CommonJS module boundary inside this repository. The scripts write `results/discovery.json` (ten controlled and four vulnerable Lodash CodeQL-guided cases) and `results/silent-spring-expanded.json` (the same ten controlled and four Lodash cases, plus a separate assignment positive control). Generated databases and downloaded tools stay in ignored `.work/`. Set `CODEQL_BIN` and `CODEQL_SEARCH_PATH` if the CLI or JavaScript libraries are installed elsewhere.
