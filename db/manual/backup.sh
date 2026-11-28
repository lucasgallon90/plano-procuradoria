#!/usr/bin/env bash
# Backup lógico do Prumo.
# Uso: DATABASE_URL=... BACKUP_DIR=./backups ./backup.sh daily|weekly
# Regras: diário retém 7 dias, semanal retém 28 dias. Nome: AAAA-MM-DD-<kind>.dump.gz
set -euo pipefail

KIND="${1:-daily}"
: "${DATABASE_URL:?defina DATABASE_URL}"
STORE="${BACKUP_DIR:-./backups}"
KEEP_DAYS_DAILY=7
KEEP_DAYS_WEEKLY=28

case "$KIND" in
  daily) KEEP="$KEEP_DAYS_DAILY" ;;
  weekly) KEEP="$KEEP_DAYS_WEEKLY" ;;
  *) echo "kind inválido: $KIND" >&2; exit 2 ;;
esac

mkdir -p "$STORE"
STAMP="$(date -u +%F)"
FILE="$STORE/${STAMP}-${KIND}.dump.gz"

# dump custom format (restaurável com pg_restore), comprimido
pg_dump "$DATABASE_URL" --no-owner --no-privileges --format=custom \
  | gzip -9 > "$FILE.tmp"
mv "$FILE.tmp" "$FILE"

BYTES="$(stat -c%s "$FILE")"
SHA="$(sha256sum "$FILE" | cut -d' ' -f1)"
printf '%s|%s|%s|%s|%s\n' "$(date -u +%FT%TZ)" "$KIND" "$BYTES" "$SHA" "$FILE" >> "$STORE/manifest.log"

# registro no banco (se a tabela existir)
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c \
  "insert into backups (kind, bytes, sha256, location) values ('$KIND', $BYTES, '$SHA', '$FILE')" \
  >/dev/null 2>&1 || echo "aviso: não registrou em backups" >&2

# retenção por data no nome do arquivo (determinístico, não depende de mtime)
LIMIT="$(date -u -d "-${KEEP} days" +%F)"
for f in "$STORE"/*-"$KIND".dump.gz; do
  [ -e "$f" ] || continue
  d="$(basename "$f" | cut -d- -f1-3)"
  if [[ "$d" < "$LIMIT" ]]; then
    rm -f "$f"
    echo "removido por retenção: $f"
  fi
done

echo "ok $FILE ${BYTES}B sha256=$SHA"
