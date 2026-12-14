#!/bin/bash
set -eu
umask 077
cd "$HOME/.greywiese"
exec 8>run/check.lock
flock -n 8 || exit 0
if ! runtime/pg/bin/pg_ctl -D "$PWD/data/db" status >/dev/null; then
  runtime/pg/bin/pg_ctl -D "$PWD/data/db" -l "$PWD/log/postgres.log" start 8>&-
fi
if ! REDISCLI_AUTH="$(awk '/^requirepass/{print $2}' redis.conf)" runtime/bin/redis-cli -s "$PWD/run/redis.sock" ping 2>/dev/null | grep -qx PONG; then
  runtime/bin/redis-server "$PWD/redis.conf" 8>&-
fi
if flock -n run/web.lock true; then
  nohup /bin/bash start-web.sh 8>&- </dev/null >>log/web.log 2>&1 &
fi
