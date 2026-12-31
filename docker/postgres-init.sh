#!/bin/sh
set -eu
: "${POEMS_APP_USER:?missing application role}"
: "${POEMS_APP_PASSWORD:?missing application password}"
: "${POSTGRES_DB:?missing database name}"
case "$POEMS_APP_USER" in ''|*[!a-z0-9_]*) echo 'Application role name is invalid.' >&2; exit 1;; esac
case "$POSTGRES_DB" in ''|*[!a-z0-9_]*) echo 'Database name is invalid.' >&2; exit 1;; esac
case "$POEMS_APP_PASSWORD" in *[!a-f0-9]*|'') echo 'Application password must be 64 lowercase hex characters.' >&2; exit 1;; esac
[ "${#POEMS_APP_PASSWORD}" -eq 64 ] || { echo 'Application password must be 64 lowercase hex characters.' >&2; exit 1; }
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 <<SQL
CREATE ROLE "$POEMS_APP_USER" LOGIN PASSWORD '$POEMS_APP_PASSWORD' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
ALTER DATABASE "$POSTGRES_DB" OWNER TO "$POEMS_APP_USER";
ALTER SCHEMA public OWNER TO "$POEMS_APP_USER";
SQL
