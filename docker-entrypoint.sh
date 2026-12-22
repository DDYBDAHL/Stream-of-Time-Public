#!/bin/sh
set -eu

DATA_TARGET="${DATA_DIR:-/app/data}"
if [ -n "${DATABASE_PATH:-}" ] && [ "${DATABASE_PATH}" != ":memory:" ]; then
  DATA_TARGET="$(dirname "${DATABASE_PATH}")"
fi

if [ "$(id -u)" = "0" ]; then
  TARGET_UID="${PUID:-1000}"
  TARGET_GID="${PGID:-1000}"
  mkdir -p "$DATA_TARGET" "$DATA_TARGET/scripture/bibles" "$DATA_TARGET/scripture/quran" 2>/dev/null || true
  if chown -R "${TARGET_UID}:${TARGET_GID}" "$DATA_TARGET" 2>/dev/null; then
    chmod 0700 "$DATA_TARGET" 2>/dev/null || true
    for db_file in "$DATA_TARGET"/*.db "$DATA_TARGET"/*.db-wal "$DATA_TARGET"/*.db-shm; do
      if [ -e "$db_file" ]; then
        chmod 0600 "$db_file" 2>/dev/null || true
      fi
    done
  fi

  if command -v setpriv >/dev/null 2>&1 && \
     setpriv --reuid="$TARGET_UID" --regid="$TARGET_GID" --clear-groups -- test -w "$DATA_TARGET" 2>/dev/null; then
    exec setpriv --reuid="$TARGET_UID" --regid="$TARGET_GID" --clear-groups -- "$@"
  fi

  if [ "${ALLOW_ROOT:-false}" != "true" ]; then
    echo "[entrypoint] Error: $DATA_TARGET is not writable by ${TARGET_UID}:${TARGET_GID}; refusing to run as root (set ALLOW_ROOT=true only if intentional)." >&2
    exit 1
  fi
  echo "[entrypoint] Warning: $DATA_TARGET is not writable by ${TARGET_UID}:${TARGET_GID}; running as root because ALLOW_ROOT=true." >&2
fi

exec "$@"
