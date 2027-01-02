#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
const findings = [];
const sensitiveFile = /(^|\/)(?:\.env(?:\..*)?|GeoIP\.conf|id_(?:rsa|ed25519)|[^/]+\.(?:pem|p12|pfx|key))$/i;
const patterns = [
  ["private key material", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ["GitHub access token", /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ["AWS access key ID", /\bAKIA[0-9A-Z]{16}\b/],
  ["Slack access token", /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/],
  ["long credential assignment", /\b(?:CLOUDFLARE_API_TOKEN|CF_API_TOKEN|SMTP_PASSWORD|SMTP_PASS|POSTGRES_PASSWORD|DATABASE_URL|SESSION_SECRET|JWT_SECRET)\s*[:=]\s*["']?([^\s"']{24,})/i],
];

for (const file of files) {
  if (sensitiveFile.test(file) && path.basename(file) !== ".env.example") {
    findings.push(`${file}: sensitive-looking file is tracked`);
    continue;
  }
  if (/\.(?:png|jpe?g|webp|gif|ico|woff2?|ttf|otf|pdf|zip|gz|mmdb)$/i.test(file)) continue;
  let contents;
  try {
    const info = lstatSync(file);
    if (!info.isFile()) continue;
    contents = readFileSync(file, "utf8");
  } catch { continue; }
  const lines = contents.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    for (const [label, pattern] of patterns) {
      const match = lines[index].match(pattern);
      if (!match) continue;
      if (label === "long credential assignment" && /(?:^|[/:])(?:placeholder|example|change[-_ ]?me|test[-_ ]only|your[-_ ]|replace[-_ ]with|build:build)(?:[-_/:@][^\s]*|$)|^\$\{/i.test(match[1])) continue;
      findings.push(`${file}:${index + 1}: ${label}`);
    }
  }
}

if (findings.length) {
  console.error("Potential repository secret(s) detected; values were not printed:");
  for (const finding of findings) console.error(`- ${finding}`);
  process.exit(1);
}
console.log(`Secret scan passed for ${files.length} tracked files (high-confidence patterns; not a substitute for credential rotation or provider scanning).`);
