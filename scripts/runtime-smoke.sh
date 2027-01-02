#!/usr/bin/env bash
set -Eeuo pipefail

# Runs only in CI against the disposable poems_test database. The container
# uses host networking solely so it can reach GitHub Actions' localhost-bound
# PostgreSQL service; it publishes no ports and is removed on every exit.
[[ "${POEMS_TEST_MODE:-}" == "1" ]] || { echo "Runtime smoke requires POEMS_TEST_MODE=1" >&2; exit 2; }
[[ -n "${DATABASE_URL:-}" && -n "${POEMS_TOTP_ENCRYPTION_KEY:-}" ]] || { echo "Test database and encryption fixture are required" >&2; exit 2; }
node -e 'try { const url = new URL(process.env.DATABASE_URL); if (url.pathname !== "/poems_test" || !["127.0.0.1", "localhost"].includes(url.hostname)) process.exit(1); } catch { process.exit(1); }' || { echo "Refusing runtime smoke outside local poems_test" >&2; exit 2; }

image="${POEMS_RUNTIME_IMAGE:-poems:ci}"
name="poems-runtime-smoke-${GITHUB_RUN_ID:-local}-$$"
port="39173"
cleanup() { docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT

docker run --detach --name "$name" --network host --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=64m \
  --tmpfs /app/.next/cache:rw,noexec,nosuid,size=128m \
  --tmpfs /app/media:rw,noexec,nosuid,size=128m,mode=750,uid=1000,gid=1000 \
  --security-opt no-new-privileges:true \
  --env NODE_ENV=production --env HOSTNAME=0.0.0.0 --env PORT="$port" \
  --env DATABASE_URL --env POEMS_TOTP_ENCRYPTION_KEY --env POEMS_TEST_MODE \
  --env PUBLIC_BASE_URL=http://127.0.0.1:"$port" --env POEMS_MEDIA_ROOT=/app/media \
  "$image" >/dev/null

ready=0
for _ in $(seq 1 45); do
  if curl --silent --show-error --fail --max-time 3 "http://127.0.0.1:$port/api/healthz" >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
if [[ "$ready" != 1 ]]; then
  echo "Production image failed to serve the database-backed health endpoint" >&2
  exit 1
fi
curl --silent --show-error --fail --max-time 5 "http://127.0.0.1:$port/" >/dev/null

docker exec "$name" node -e 'for (const name of ["@prisma/client", "argon2", "tsx", "otpauth", "qrcode-terminal", "pdfkit", "sharp", "jszip", "maxmind", "@tiptap/core", "@tiptap/starter-kit"]) require.resolve(name)'
docker exec "$name" ./node_modules/.bin/tsx --eval 'import { parseRichDocument } from "./src/lib/rich-content.tsx"; const value = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Runtime renderer smoke" }] }] }; if (!parseRichDocument(value)) throw new Error("Rich content parser failed in production image");'
docker exec "$name" node -e 'const fs=require("node:fs"); const path="/app/media/.runtime-smoke"; fs.writeFileSync(path,"ok",{flag:"wx"}); fs.unlinkSync(path)'
docker exec "$name" npm run admin:list >/dev/null
docker exec "$name" npm run schedule:once >/dev/null

echo "Production image runtime smoke passed (health, public route, Prisma, admin CLI, scheduler, read-only filesystem, media mount)."
