#!/usr/bin/env bash
# Starts local MongoDB, the API server, and the admin page.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

MONGO_VERSION="8.0.40"
MONGO_HOME="$ROOT/.local/mongodb"
MONGO_DATA="$ROOT/.mongo-data"
MONGO_LOG="$MONGO_DATA/mongod.log"
MONGO_PIDFILE="$MONGO_DATA/mongod.pid"
MONGOD="$MONGO_HOME/bin/mongod"

SERVER_PID=""
ADMIN_PID=""
MONGO_PID=""
STARTED_MONGO=0

log() { printf '%s\n' "$*"; }
fail() { printf 'Error: %s\n' "$*" >&2; exit 1; }

port_open() {
  nc -z 127.0.0.1 "$1" >/dev/null 2>&1 || nc -z ::1 "$1" >/dev/null 2>&1 || nc -z localhost "$1" >/dev/null 2>&1
}

wait_for_port() {
  local port="$1"
  local label="$2"
  local i
  for i in $(seq 1 60); do
    if port_open "$port"; then
      return 0
    fi
    sleep 0.25
  done
  fail "$label did not start on port $port"
}

load_node() {
  if command -v node >/dev/null 2>&1 && command -v yarn >/dev/null 2>&1; then
    return
  fi
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    # nvm is a shell function, so it must be sourced.
    . "$NVM_DIR/nvm.sh"
  fi
  command -v node >/dev/null 2>&1 || fail "Node.js is not installed or not on PATH"
  command -v yarn >/dev/null 2>&1 || fail "Yarn is not installed. Run: npm install -g yarn"
}

mongo_download_url() {
  local arch
  arch="$(uname -m)"
  case "$arch" in
    arm64|aarch64) printf 'https://fastdl.mongodb.org/osx/mongodb-macos-arm64-%s.tgz\n' "$MONGO_VERSION" ;;
    x86_64) printf 'https://fastdl.mongodb.org/osx/mongodb-macos-x86_64-%s.tgz\n' "$MONGO_VERSION" ;;
    *) fail "Unsupported Mac architecture: $arch" ;;
  esac
}

install_mongodb() {
  if [ -x "$MONGOD" ]; then
    return
  fi

  local url tarball extracted
  url="$(mongo_download_url)"
  tarball="$ROOT/.local/mongodb.tgz"
  mkdir -p "$ROOT/.local"

  log "Downloading MongoDB $MONGO_VERSION..."
  curl -L --fail --retry 3 -o "$tarball" "$url"
  tar -xzf "$tarball" -C "$ROOT/.local"
  rm -f "$tarball"

  extracted="$(find "$ROOT/.local" -maxdepth 1 -type d -name 'mongodb-macos-*' | head -n 1)"
  [ -n "$extracted" ] || fail "MongoDB download did not extract correctly"
  rm -rf "$MONGO_HOME"
  mv "$extracted" "$MONGO_HOME"
  [ -x "$MONGOD" ] || fail "mongod was not found after install"
  log "MongoDB installed in .local/mongodb"
}

start_mongodb() {
  mkdir -p "$MONGO_DATA"
  if port_open 27017; then
    log "MongoDB already running on port 27017"
    return
  fi

  log "Starting local MongoDB..."
  "$MONGOD" --dbpath "$MONGO_DATA" --port 27017 --bind_ip 127.0.0.1 --logpath "$MONGO_LOG" --pidfilepath "$MONGO_PIDFILE" --fork >/dev/null
  STARTED_MONGO=1
  MONGO_PID="$(cat "$MONGO_PIDFILE")"
  wait_for_port 27017 "MongoDB"
  log "MongoDB ready on mongodb://127.0.0.1:27017/creatorapp"
}

stop_mongodb() {
  [ "$STARTED_MONGO" -eq 1 ] || return 0
  log "Stopping local MongoDB..."
  if [ -n "$MONGO_PID" ]; then
    kill "$MONGO_PID" >/dev/null 2>&1 || true
  elif [ -f "$MONGO_PIDFILE" ]; then
    kill "$(cat "$MONGO_PIDFILE")" >/dev/null 2>&1 || true
  fi
  local i
  for i in $(seq 1 40); do
    port_open 27017 || return 0
    sleep 0.25
  done
}

ensure_env() {
  if [ -f "$ROOT/server/.env" ]; then
    return
  fi
  local secret
  secret="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
  cat > "$ROOT/server/.env" <<EOF
# Local development values. Do not commit this file.
NODE_ENV=development
PORT=4000
MONGO_URL=mongodb://127.0.0.1:27017/creatorapp
JWT_SECRET=${secret}
OTP_MODE=test
ADMIN_PHONE=9000000001
CORS_ORIGINS=http://localhost:5173,http://localhost:8081
EOF
  log "Created server/.env"
}

install_deps() {
  if [ ! -d "$ROOT/server/node_modules" ]; then
    log "Installing server packages..."
    (cd "$ROOT/server" && yarn)
  fi
  if [ ! -d "$ROOT/server/admin/node_modules" ]; then
    log "Installing admin packages..."
    (cd "$ROOT/server/admin" && yarn)
  fi
}

stop_tree() {
  local pid="$1"
  [ -n "$pid" ] || return 0
  local child
  for child in $(pgrep -P "$pid" || true); do
    stop_tree "$child"
  done
  kill "$pid" >/dev/null 2>&1 || true
}

cleanup() {
  trap - INT TERM EXIT
  log ""
  log "Stopping server and admin..."
  stop_tree "$SERVER_PID"
  stop_tree "$ADMIN_PID"
  wait >/dev/null 2>&1 || true
  stop_mongodb
}

load_node
install_mongodb
start_mongodb
trap cleanup INT TERM EXIT
ensure_env
install_deps

if port_open 4000; then
  fail "Port 4000 is already in use. Stop the other server and try again."
fi
if port_open 5173; then
  fail "Port 5173 is already in use. Stop the other admin page and try again."
fi

log "Seeding admin user and sample tasks..."
(cd "$ROOT/server" && yarn seed)

log "Starting server..."
(cd "$ROOT/server" && yarn dev) &
SERVER_PID=$!
wait_for_port 4000 "Server"

log "Starting admin..."
(cd "$ROOT/server/admin" && yarn dev) &
ADMIN_PID=$!
wait_for_port 5173 "Admin"

ADMIN_PHONE="$(grep -E '^ADMIN_PHONE=' "$ROOT/server/.env" | cut -d= -f2-)"

log ""
log "Ready."
log "  Admin:  http://localhost:5173"
log "  Server: http://localhost:4000"
log "  Login:  ${ADMIN_PHONE:-9000000001}  (OTP is shown in this window)"
log "Press Ctrl+C to stop."
log ""

wait
