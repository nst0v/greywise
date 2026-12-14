#!/bin/bash
# Switch only after staging the standalone server and its public assets.
set -eu
umask 077
cd "$HOME/.greywiese"
exec 7>run/release.lock
flock -n 7
[[ "$1" =~ ^v[0-9]+$ ]]
target="releases/$1"
test -s "$target/entry.mjs" && test -s "$target/.next/BUILD_ID" || exit 2
test ! -e "$target/.env"
previous=$(readlink current)
activate() {
  ln -sfn "$1" run/incoming
  mv -Tf run/incoming current
  if test -f run/web.pid; then
    pid=$(cat run/web.pid)
    if [[ "$pid" =~ ^[1-9][0-9]*$ ]] && [[ "$(readlink "/proc/$pid/exe")" == "$PWD/runtime/bin/node" ]]; then
      kill -TERM "$pid"
      flock -w 15 run/web.lock true
    fi
  fi
  /bin/bash ensure-services.sh 7>&-
}
activate "$target"
for try in {1..15}; do
  if curl --unix-socket "$PWD/run/portal.sock" -fs --max-time 6 -H 'X-Forwarded-Proto: https' http://greywiese.site/api/health >/dev/null; then
    exit 0
  fi
  sleep 1
done
activate "$previous"
exit 1
