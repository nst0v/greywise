#!/bin/bash
set -eu
umask 077
cd "$HOME/.greywiese"
exec 9>run/web.lock
flock -n 9 || exit 0
root="$PWD"
cd -P current
export NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 UV_THREADPOOL_SIZE=2 VIPS_CONCURRENCY=1
export __NEXT_PRIVATE_STANDALONE_CONFIG
__NEXT_PRIVATE_STANDALONE_CONFIG="$("$root/runtime/bin/node" -p "JSON.stringify(require('./.next/required-server-files.json').config)")"
echo $$ > "$root/run/web.pid"
exec "$root/runtime/bin/node" --env-file="$root/portal.env" --v8-pool-size=2 --max-old-space-size=640 --require @aws-sdk/client-s3 entry.mjs
