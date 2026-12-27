#!/usr/bin/env bash
# ./deploy.sh            builds the current code and replaces the running copies one at a time
# ./deploy.sh rollback   goes back to the version before
# If a new copy does not become healthy, the last good version is put back by itself.
set -euo pipefail
cd "$(dirname "$0")"

copies=(api1 api2 worker web1 web2)
current=$(sed -n 1p .release 2>/dev/null || true)
previous=$(sed -n 2p .release 2>/dev/null || true)

switch() { # one copy at a time, so that another one always answers
  for copy in "${copies[@]}"; do
    VERSION=$1 docker compose up -d --no-build --no-deps --wait --wait-timeout 120 "$copy" || return 1
    sleep 8 # the balancer notices the healthy copy
  done
}

if [ "${1:-}" = rollback ]; then
  [ -n "$previous" ] || { echo "There is no earlier version."; exit 1; }
  switch "$previous"
  printf '%s\n%s\n' "$previous" "$current" > .release
  echo "Back on version $previous."
  exit
fi

version=$(date -u +%Y%m%d-%H%M%S)
VERSION=$version docker compose build api1 web1
VERSION=$version docker compose up -d --no-build --wait mongo redis
if switch "$version"; then
  VERSION=$version docker compose up -d --no-build --no-deps balancer
  printf '%s\n%s\n' "$version" "$current" > .release
  echo "Version $version is live."
else
  echo "Version $version is not healthy. Its last log lines:"
  VERSION=$version docker compose logs --tail 30 api1 web1 || true
  [ -z "$current" ] || { switch "$current"; echo "Version $current is back."; }
  exit 1
fi
