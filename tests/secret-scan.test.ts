import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const scanner = path.resolve("scripts/secret-scan.mjs");

function temporaryGitRepository(files: Record<string, string>) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "poems-secret-scan-"));
  for (const [relative, contents] of Object.entries(files)) {
    const target = path.join(directory, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, contents);
  }
  spawnSync("git", ["init", "--quiet"], { cwd: directory });
  spawnSync("git", ["add", "--all"], { cwd: directory });
  return directory;
}

test("repository secret scan passes placeholders and reports paths without leaking detected values", () => {
  const placeholder = "postgresql://user:placeholder@localhost/db";
  const directory = temporaryGitRepository({
    ".env.example": `DATABASE_URL=${placeholder}\n`,
    "src/index.ts": "export const ready = true;\n",
  });
  try {
    const result = spawnSync(process.execPath, [scanner], { cwd: directory, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, /placeholder@/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("repository secret scan rejects tracked credentials without printing their value", () => {
  const syntheticToken = `ghp_${"A".repeat(40)}`;
  const directory = temporaryGitRepository({ "src/config.ts": `const credential = "${syntheticToken}";\n` });
  try {
    const result = spawnSync(process.execPath, [scanner], { cwd: directory, encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /src\/config\.ts:1: GitHub access token/);
    assert.doesNotMatch(result.stderr, new RegExp(syntheticToken));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("repository secret scan rejects tracked environment files", () => {
  const directory = temporaryGitRepository({ ".env.production": "SAFE=not-a-secret\n" });
  try {
    const result = spawnSync(process.execPath, [scanner], { cwd: directory, encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /\.env\.production: sensitive-looking file is tracked/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("repository secret scan never follows a tracked symlink outside the checkout", () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "poems-secret-scan-link-"));
  const outside = path.join(os.tmpdir(), `poems-secret-scan-outside-${Date.now()}.txt`);
  try {
    writeFileSync(outside, `const credential = "ghp_${"B".repeat(40)}";\n`);
    symlinkSync(outside, path.join(directory, "linked-source.ts"));
    spawnSync("git", ["init", "--quiet"], { cwd: directory });
    spawnSync("git", ["add", "--all"], { cwd: directory });
    const result = spawnSync(process.execPath, [scanner], { cwd: directory, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stderr, /GitHub access token/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
    rmSync(outside, { force: true });
  }
});
