# Detecting deletion-based prototype pollution

## Research goal

This project asks whether a CodeQL-guided runtime detector can confirm **prototype property deletion** and a resulting change to a security-relevant decision in controlled JavaScript functions and selected Lodash versions. It compares those cases with Silent Spring's assignment query. A missing property alone establishes a deletion; matched control and treated runs must make different decisions to demonstrate an effect. A/B/C remains a supporting experiment on input selection and detection checks.

Published [Lodash `_.unset`/`_.omit` advisories](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) and the [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) motivate the test cases. [findings.md](findings.md) contains the four main comparisons, supporting experiments, measured results, and limitations.

## Setup and run

Use Node.js **24.x** and npm. From a fresh checkout:

```sh
npm ci
npm test
npm run lint
npm run evaluate
npm run evaluate:lodash
```

The last two commands write `results/evaluation.json` and `results/lodash.json`. `npm run format` formats the source, tests, scripts, documentation, and package manifest. The pinned vulnerable Lodash versions are research dependencies and may be flagged by `npm audit`.

### CodeQL and Silent Spring setup

The CodeQL-guided workflow and Silent Spring comparison additionally require CodeQL CLI **2.9.2** and Silent Spring revision `a48fcff103db2610555f31b5311e2bd74c5adb40`. On Linux, run these commands from the repository root after `npm ci`:

```sh
mkdir -p .work
git clone https://github.com/KTH-LangSec/silent-spring.git .work/silent-spring
git -C .work/silent-spring checkout a48fcff103db2610555f31b5311e2bd74c5adb40
git -C .work/silent-spring submodule update --init codeql/ql
curl -L --fail https://github.com/github/codeql-cli-binaries/releases/download/v2.9.2/codeql-linux64.zip -o .work/codeql-linux64.zip
unzip -q .work/codeql-linux64.zip -d .work
npm run evaluate:discovery
npm run evaluate:silent-spring
```

The scripts write `results/discovery.json` (ten controlled and five Lodash CodeQL-guided cases) and `results/silent-spring-expanded.json` (ten controlled and ten Lodash comparison cases). Generated databases and downloaded tools stay in ignored `.work/`. Set `CODEQL_BIN` and `CODEQL_SEARCH_PATH` if the CLI or JavaScript libraries are installed elsewhere.
