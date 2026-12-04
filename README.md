# Detecting deletion-based prototype pollution

## Research goal

This project asks whether inputs aimed at **existing prototype properties** expose deletion bugs more often, or in fewer executions, than ordinary prototype-pollution inputs. It also asks whether a removed property changes a security-relevant decision. A missing property alone establishes a deletion; a matched control and treated run must make different decisions to demonstrate an effect.

Published [Lodash `_.unset`/`_.omit` advisories](https://github.com/lodash/lodash/security/advisories/GHSA-xxjr-mmjv-4gpg) and the [array-path bypass advisory](https://github.com/lodash/lodash/security/advisories/GHSA-f23m-r3pf-42rh) motivate the test cases. The project measures controlled fixtures, selected Lodash versions and paths, a CodeQL-guided candidate workflow, and a comparison with Silent Spring's assignment query. [findings.md](findings.md) contains the experiment definitions, all case tables, measured results, and limitations.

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

The scripts write `results/discovery.json` and `results/silent-spring-expanded.json`. Generated databases and downloaded tools stay in ignored `.work/`. Set `CODEQL_BIN` and `CODEQL_SEARCH_PATH` if the CLI or JavaScript libraries are installed elsewhere. The legacy four-fixture raw comparison is retained as `results/silent-spring.csv`; the expanded JSON is the current 20-case comparison.
