#!/bin/sh
set -eu
cd -- "$(dirname -- "$0")"
if [ "${1:-}" = "--player-link" ]; then
  [ "$#" = 2 ] && [ "$2" = 'starmap-companion://open/' ] || exit 2
  exec node server.mjs --open --party
fi
exec node server.mjs --open
