/** Return the newest exact-revision CI workflow state; an older success cannot mask a retry. */
export function latestCiStatus(document, revision) {
  if (!document || !Array.isArray(document.workflow_runs) || typeof revision !== "string") return "invalid";
  const runs = document.workflow_runs
    .filter((run) => run && run.name === "CI" && run.head_sha === revision)
    .sort((left, right) => {
      const byDate = Date.parse(right.created_at ?? "") - Date.parse(left.created_at ?? "");
      return Number.isFinite(byDate) && byDate !== 0 ? byDate : Number(right.id ?? 0) - Number(left.id ?? 0);
    });
  const run = runs[0];
  return run && typeof run.status === "string" && typeof run.conclusion === "string"
    ? `${run.status}:${run.conclusion}`
    : run && typeof run.status === "string" ? `${run.status}:pending` : "missing";
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  let input = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (part) => { input += part; });
  process.stdin.on("end", () => {
    try { process.stdout.write(latestCiStatus(JSON.parse(input), process.argv[2])); }
    catch { process.stdout.write("invalid"); }
  });
}
