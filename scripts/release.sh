#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $EUID -eq 0 ]]; then
  echo 'Run scripts/release.sh as the normal repository owner; it will request sudo only for deploy.sh.' >&2
  exit 2
fi

SOURCE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
cd "$SOURCE"
[[ -d node_modules ]] || { echo 'Dependencies are not installed in this checkout. Run npm ci as the repository owner, then retry.' >&2; exit 2; }
[[ -f package-lock.json && -f tsconfig.json ]] || { echo 'The lockfile or TypeScript configuration is missing.' >&2; exit 2; }

branch=$(git branch --show-current)
[[ "$branch" == main ]] || { echo "Refusing release from branch '$branch'; check out main first." >&2; exit 2; }
[[ -z "$(git status --porcelain)" ]] || { echo 'Refusing a dirty checkout; commit or safely move the source changes first.' >&2; exit 2; }
git diff --check
git fetch --quiet origin main
revision=$(git rev-parse HEAD)
remote_revision=$(git rev-parse origin/main)
[[ "$revision" == "$remote_revision" ]] || { echo 'Local main is not the current origin/main revision.' >&2; exit 2; }

available_kb=$(df -Pk /opt | awk 'NR == 2 { print $4 }')
[[ "$available_kb" =~ ^[0-9]+$ ]] && (( available_kb >= 1048576 )) || { echo 'Less than 1 GiB is available on the /opt filesystem.' >&2; exit 2; }

echo "Verifying GitHub Actions for source revision ${revision:0:12}."
if ! command -v curl >/dev/null 2>&1 || ! command -v node >/dev/null 2>&1; then
  echo 'curl and Node.js are required to verify the public GitHub Actions result.' >&2
  exit 2
fi
ci_json=$(curl --fail --silent --show-error --connect-timeout 5 --max-time 20 "https://api.github.com/repos/PratikAeraple/poems/actions/runs?head_sha=${revision}&per_page=100")
ci_result=$(printf '%s' "$ci_json" | node -e 'let input="";process.stdin.setEncoding("utf8");process.stdin.on("data",part=>input+=part);process.stdin.on("end",()=>{try{const doc=JSON.parse(input);const runs=(doc.workflow_runs??[]).filter(run=>run.head_sha===process.argv[1]&&run.name!=="pages build and deployment");runs.sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));const run=runs.find(item=>item.status==="completed");process.stdout.write(run?`${run.status}:${run.conclusion}`:"missing")}catch{process.stdout.write("invalid")}})' "$revision")
[[ "$ci_result" == 'completed:success' ]] || { echo "The exact source revision does not have a completed successful Actions run (status: ${ci_result})." >&2; exit 2; }

echo 'Running source lint, type validation, unit tests, production build and dependency audit.'
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm audit --audit-level=high

echo "Source checks passed for ${revision:0:12}; starting the existing backup/migration/deploy workflow."
sudo "$SOURCE/scripts/deploy.sh"
