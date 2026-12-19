# Detecting deletion-based prototype pollution

## Research goal

This project asks whether a runtime detector can confirm **prototype property deletion** in ten controlled JavaScript functions with distinct deletion patterns and selected vulnerable Lodash paths, and how a CodeQL-guided workflow compares with Silent Spring's assignment query on the same cases. Five separate controlled functions test for false-positive deletion reports. Matched control and treated runs also record whether deletion changes a security-relevant decision. The supporting experiment compares injection-oriented inputs with an addition check (A), injection-oriented inputs with a deletion check (B), and four deletion-triggering paths per function with a deletion check (C).

The detector records the monitored prototype's own property names before and after a workload. It reports a lasting removal when a previously present name is absent afterward. The application benchmarks exercise ordinary routes or pages in Hackathon Starter, Hexo, and Rocket.Chat. Matched runs preserve or deliberately remove markers from test-owned prototypes. A test policy shows the effect on route status or generated page content. Both the direct and CodeQL-guided runs confirmed **60/60 seeded deletions** and **12/12 changed outputs**.

A local consequence demo shows why a removal can matter: vulnerable Lodash removes an inherited block flag, changing the app's actual `/restricted` page from **HTTP 403** to **HTTP 200**. The server uses a test-owned prototype.

The published Lodash advisories motivate the package cases. [Lodash `_.unset` and `_.omit` advisory](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) · [Array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh)

[Findings](findings.md) describes each experiment, its measured results, and the limits of those results. The [results directory](results/) contains the case-level JSON.

## Setup and run

Use Node.js **24.x** and npm. Run the commands below from the repository root.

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

The evaluation commands write `controlled-deletions.json`, `false-positives.json`, `evaluation.json`, `lodash.json`, `lodash-controls.json`, and `consequence-demo.json` under `results/`. `npm run format` formats the source, tests, scripts, documentation, and package manifest. The pinned vulnerable Lodash versions are research dependencies and may be flagged by `npm audit`.

Controlled JavaScript cases are organized under [intended-deletion](test/fixtures/intended-deletion/), [false-positive](test/fixtures/false-positive/), and [control](test/fixtures/control/). The last folder contains Silent Spring's assignment positive control.

The implementation is grouped under `src/`: [detector](src/detector/) contains runtime checks, [fixtures](src/fixtures/) contains case catalogs and isolated execution, [evaluation](src/evaluation/) contains A/B/C and runtime result workflows, [analysis](src/analysis/) contains CodeQL and Silent Spring integration, and [consequence-demo](src/consequence-demo/) contains the local web app.

### Application benchmarks

The application setup runs on Linux x86-64 and uses Node.js 24, Bash, Git, `curl`, and `tar` with gzip and xz support. It downloads the exact application revisions in the Silent Spring benchmark, Node.js **14.19.3** for Hackathon Starter and Rocket.Chat, and Meteor **2.7.3** to build Rocket.Chat. Hexo uses your Node.js 24 installation. The first setup downloads dependencies and builds Rocket.Chat, which can take several minutes. The setup stores supporting files under `.work/real-apps/` and checks out Rocket.Chat under `${XDG_CACHE_HOME:-$HOME/.cache}/prototype-deletion-detection/rocket-chat`. The runner starts and stops a temporary local MongoDB instance using the Meteor bundle.

Run the setup and the direct runtime benchmark.

```sh
bash scripts/setup-real-apps.sh
node scripts/evaluate-real-apps.js
```

After completing the [CodeQL and Silent Spring setup](#codeql-and-silent-spring-setup), run the guided benchmark using the same application setup.

```sh
node scripts/evaluate-real-apps.js --codeql-guided
```

Each application has four routes or pages and five checkpoints per route or page. The direct run measures the test-owned deletions at those checkpoints and a test policy that reads the first property for each route or page. When the property is present, the HTTP routes return 403 with an access denied message and Hexo writes an access denied page. After deletion, the HTTP routes return 200 with their normal responses and Hexo writes the normal page. The guided run first scans copies of the pinned source trees with CodeQL, matches reports to the seeded statements, and executes those statements at the associated checkpoints. The two commands write [real-apps.json](results/real-apps.json) and [real-apps-codeql.json](results/real-apps-codeql.json), respectively. [Application findings](findings.md#runtime-evaluation-on-three-silent-spring-applications)

### Consequence demo

Run `npm run demo`, then open **http://127.0.0.1:3000**. Select **Open restricted page** to see HTTP 403. Return to the home page, select **Remove prototype property**, then select **Open restricted page** again to see HTTP 200 and demo-only content. Select **Reset prototype** to restore the block and repeat the sequence without restarting the server. The app uses basic HTML and Node's built-in HTTP server, binds only to localhost, and involves no real accounts or documents. Set `PORT` to another local port if needed; stop the server with Ctrl+C.

### CodeQL and Silent Spring setup

The CodeQL-guided experiments and Silent Spring comparison use CodeQL CLI **2.9.2** and the JavaScript query libraries pinned by Silent Spring revision `a48fcff103db2610555f31b5311e2bd74c5adb40`. On Linux x86-64 with `unzip`, run these commands from the repository root after `npm ci`.

```sh
mkdir -p .work
git init .work/silent-spring
git -C .work/silent-spring fetch --depth=1 https://github.com/KTH-LangSec/silent-spring.git a48fcff103db2610555f31b5311e2bd74c5adb40
git -C .work/silent-spring checkout --detach FETCH_HEAD
git -C .work/silent-spring submodule update --init --depth=1 codeql/ql
curl -L --fail https://github.com/github/codeql-cli-binaries/releases/download/v2.9.2/codeql-linux64.zip -o .work/codeql-linux64.zip
unzip -q .work/codeql-linux64.zip -d .work
printf '%s\n' '{"type":"commonjs"}' > .work/codeql/package.json
npm run evaluate:discovery
npm run evaluate:silent-spring
```

The `package.json` gives CodeQL 2.9.2's TypeScript extractor a CommonJS module boundary inside this repository. The scripts write `results/discovery.json` (ten controlled and four vulnerable Lodash CodeQL-guided cases) and `results/silent-spring-expanded.json` (the same ten controlled and four Lodash cases, plus a separate assignment positive control). Generated databases and downloaded tools stay in ignored `.work/`. Set `CODEQL_BIN` and `CODEQL_SEARCH_PATH` if the CLI or JavaScript libraries are installed elsewhere.
