#!/usr/bin/env bash
set -euo pipefail

# Resolve the repository root even when the script is launched elsewhere.
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
workspace="$root/.work/real-apps"
mkdir -p "$workspace"

checkout() {
  local name=$1 repository=$2 revision=$3
  local target="$workspace/$name"
  if [ ! -d "$target/.git" ]; then
    git init --quiet "$target"
  fi
  # Fetch the pinned revision only when the local checkout needs it.
  if [ "$(git -C "$target" rev-parse --verify HEAD 2>/dev/null || true)" != "$revision" ]; then
    git -C "$target" fetch --depth=1 "$repository" "$revision"
    git -C "$target" checkout --detach FETCH_HEAD
  fi
}

checkout hackathon-starter https://github.com/sahat/hackathon-starter.git 53e1ead2b52af28b385ee5ae2b144bca0fd80732
checkout hexo https://github.com/hexojs/hexo.git 0c6380caa768f892e02372c553266871a296d774
# Build Rocket.Chat outside this repository's TypeScript dependency tree.
rocket_source="${XDG_CACHE_HOME:-$HOME/.cache}/prototype-deletion-detection/rocket-chat"
if [ ! -e "$workspace/rocket-chat" ]; then
  mkdir -p "$rocket_source"
  ln -s "$rocket_source" "$workspace/rocket-chat"
fi
checkout rocket-chat https://github.com/RocketChat/Rocket.Chat.git 404cfffe3fcee219579efce47ee0cab114162c69

# Keep the legacy runtime local to the benchmark workspace.
if [ ! -x "$workspace/node14/bin/node" ]; then
  mkdir -p "$workspace/node14"
  curl -fsSL https://nodejs.org/dist/v14.19.3/node-v14.19.3-linux-x64.tar.xz |
    tar -xJ --strip-components=1 -C "$workspace/node14"
fi

export METEOR_WAREHOUSE_DIR="$workspace/meteor273"
if [ ! -x "$METEOR_WAREHOUSE_DIR/meteor" ]; then
  mkdir -p "$METEOR_WAREHOUSE_DIR"
  curl -fsSL https://static.meteor.com/packages-bootstrap/2.7.3/meteor-bootstrap-os.linux.x86_64.tar.gz |
    tar -xz --strip-components=1 -C "$METEOR_WAREHOUSE_DIR"
fi
# The historical Meteor tool uses CommonJS inside this ES-module repository.
printf '%s\n' '{"type":"commonjs"}' > "$METEOR_WAREHOUSE_DIR/package.json"

# Install Hexo with the current Node.js before switching PATH for the older apps.
(cd "$workspace/hexo" && npm install --omit=dev --ignore-scripts --no-audit --no-fund)
export PATH="$workspace/node14/bin:$METEOR_WAREHOUSE_DIR:$PATH"
(cd "$workspace/hackathon-starter" && npm ci --only=production --no-audit --no-fund)
(
  cd -P "$workspace/rocket-chat"
  export YARN_ENABLE_TELEMETRY=0 YARN_NPM_REGISTRY_SERVER=https://registry.npmjs.org
  # The benchmark runs server workloads and needs no browser binaries.
  export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
  node .yarn/releases/yarn-3.2.2.cjs install
  node .yarn/releases/yarn-3.2.2.cjs build:ci -- --directory dist
)
# The compiled Meteor server has its own package manifest and dependencies.
rocket_bundle="$workspace/rocket-chat/apps/meteor/dist/bundle"
printf '%s\n' '{"type":"commonjs"}' > "$rocket_bundle/package.json"
(cd "$rocket_bundle/programs/server" && npm install --production --no-audit --no-fund)
