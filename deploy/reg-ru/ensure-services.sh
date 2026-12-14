#!/bin/bash
set -eu
umask 077
cd "$HOME/.greywiese"
exec 8>run/check.lock
flock -n 8 || exit 0
if ! runtime/pg/bin/pg_ctl -D "$PWD/data/db" status >/dev/null; then
  runtime/pg/bin/pg_ctl -D "$PWD/data/db" -l "$PWD/log/postgres.log" start 8>&-
fi
# A failed PING may mean the server is busy. Never start a second writer on its AOF.
redis_pid=''
if [[ -r run/redis.pid ]]; then read -r redis_pid <run/redis.pid || true; fi
if ! [[ "$redis_pid" =~ ^[1-9][0-9]*$ && /proc/$redis_pid/exe -ef runtime/bin/redis-server ]]; then
  for binary in /proc/[0-9]*/exe; do
    if [[ "$binary" -ef runtime/bin/redis-server ]]; then exit 1; fi
  done
  runtime/bin/redis-server "$PWD/redis.conf" 8>&-
fi
if flock -n run/web.lock true; then
  nohup /bin/bash start-web.sh 8>&- </dev/null >>log/web.log 2>&1 &
fi
