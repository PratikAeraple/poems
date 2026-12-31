#!/bin/sh
set -eu
: "${POEMS_APP_USER:?missing application role}"
: "${POEMS_APP_PASSWORD:?missing application password}"
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 \
  --set app_user="$POEMS_APP_USER" --set app_password="$POEMS_APP_PASSWORD" --set db_name="$POSTGRES_DB" <<'SQL'
CREATE ROLE :"app_user" LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
ALTER DATABASE :"db_name" OWNER TO :"app_user";
ALTER SCHEMA public OWNER TO :"app_user";
SQL
