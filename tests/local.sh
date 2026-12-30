#!/bin/bash
set -eu
export MONGOMS_SYSTEM_BINARY="$(node -e 'require("mongodb-memory-server-core").MongoBinary.getPath({version:"7.0.14"}).then(p=>console.log(p));undefined' |tail -1)"
work=$(mktemp -d)
export HOME="$work"
export TF_TEST_DIR="$HOME" MONGODB_URI="mongodb://127.0.0.1:27861/throttle_local?replicaSet=throttleLocal"
export META_APP_ID="" THREADS_APP_ID="" INSTAGRAM_APP_ID="" META_APP_SECRET="" THREADS_APP_SECRET="" INSTAGRAM_APP_SECRET="" LOCAL_CALLBACK_ORIGIN=""
touch "$HOME/.test-directory"
stop_server(){
 if [ -n "${pid:-}" ]; then
    kill -TERM "$pid" 2>/dev/null || true
    wait "$pid" || true
    pid=""
 fi
}
trap 'stop_server; if [ -n "$work" ] && [ -f "$work/.test-directory" ];then rm -rf -- "$work";fi' EXIT
for pass in first restart; do
 node --import ./tests/local-stub.mjs local/start.mjs >"$HOME/server.log" 2>&1 &
 pid=$!
 for i in {1..60}; do grep -q 'Persistent local shop' "$HOME/server.log" && break; kill -0 "$pid" 2>/dev/null || break; sleep 1; done
 if ! grep -q 'Persistent local shop' "$HOME/server.log"; then grep -e 'failed' -e 'Error:' "$HOME/server.log" || true; exit 1; fi
 python3 -u tests/local.py "$pass" || { grep -e 'failed' -e 'Error:' "$HOME/server.log" || true; exit 1; }
 stop_server
done
