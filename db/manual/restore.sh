#!/usr/bin/env bash
# Restauração de um backup do Prumo em um banco alvo (use um banco descartável no teste).
# Uso local:   PGHOST=<dir do pgdata> PGUSER=postgres TARGET_DB=prumo_restore ./restore.sh backups/2026-11-28-daily.dump.gz
# Uso Neon:    ADMIN_URL=<url .../postgres> DATABASE_URL=<url .../prumo_restore> TARGET_DB=prumo_restore ./restore.sh <arquivo>
set -euo pipefail

FILE="$(realpath "${1:?informe o arquivo .dump.gz}")"
TARGET="${TARGET_DB:-prumo_restore}"
ADMIN_DB="${ADMIN_DB:-postgres}"

# 1) confere o sha256 contra o manifesto, se existir
MANIFEST="$(dirname "$FILE")/manifest.log"
if [ -f "$MANIFEST" ]; then
  EXPECTED="$(grep -F "|$FILE" "$MANIFEST" | tail -1 | cut -d'|' -f4 || true)"
  ACTUAL="$(sha256sum "$FILE" | cut -d' ' -f1)"
  if [ -n "$EXPECTED" ] && [ "$EXPECTED" != "$ACTUAL" ]; then
    echo "ERRO: sha256 não confere (esperado $EXPECTED, obtido $ACTUAL)" >&2
    exit 3
  fi
  echo "sha256 conferido: $ACTUAL"
fi

# 2) banco alvo limpo
if [ -n "${ADMIN_URL:-}" ]; then
  psql "$ADMIN_URL" -q -c "drop database if exists $TARGET" >/dev/null
  psql "$ADMIN_URL" -q -c "create database $TARGET" >/dev/null
  TARGET_URL="${TARGET_URL:?defina TARGET_URL apontando para $TARGET}"
else
  psql -d "$ADMIN_DB" -q -c "drop database if exists $TARGET" >/dev/null
  psql -d "$ADMIN_DB" -q -c "create database $TARGET" >/dev/null
  TARGET_URL="$TARGET"
fi

# 3) restaura
gunzip -c "$FILE" | pg_restore --no-owner --no-privileges --exit-on-error -d "$TARGET_URL"
echo "restaurado em $TARGET"
