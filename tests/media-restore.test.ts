import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test("encrypted media snapshot restores only to a new isolated directory", async () => {
  const root = await mkdtemp(join(tmpdir(), "poems-media-test-"));
  try {
    const source = join(root, "source");
    const backup = join(root, "snapshot.tar.enc");
    const tar = join(root, "snapshot.tar");
    const key = join(root, "backup.key");
    const live = join(root, "live-media");
    const parent = join(root, "restore-check");
    const target = join(parent, "media");
    await mkdir(source);
    await mkdir(parent);
    await mkdir(live);
    await writeFile(join(source, "artwork.png"), Buffer.from("synthetic fixture"));
    await writeFile(key, "ab".repeat(32), { mode: 0o600 });
    execFileSync("tar", ["-C", source, "-cf", tar, "."]);
    const cryptoScript = resolve("scripts/backup-crypto.mjs");
    const encrypted = execFileSync(process.execPath, [cryptoScript, "encrypt", key], { input: await readFile(tar) });
    await writeFile(backup, encrypted, { mode: 0o600 });
    const env = { ...process.env, POEMS_BACKUP_KEY_FILE: key, POEMS_MEDIA_DIR: live };
    const restore = resolve("scripts/restore-media.sh");
    const output = execFileSync("sh", [restore, backup, target], { env, encoding: "utf8" });
    assert.match(output, /Isolated media restore verified: 1 files/);
    assert.equal((await readFile(join(target, "artwork.png"))).toString(), "synthetic fixture");
    assert.throws(() => execFileSync("sh", [restore, backup, live], { env, encoding: "utf8" }), /live media directory/);
    assert.throws(() => execFileSync("sh", [restore, backup, target], { env, encoding: "utf8" }), /must not already exist/);
    const unsafeSource = join(root, "unsafe-source");
    const unsafeTar = join(root, "unsafe.tar");
    const unsafeBackup = join(root, "unsafe.tar.enc");
    const unsafeTarget = join(parent, "unsafe-restore");
    await mkdir(unsafeSource);
    await writeFile(join(unsafeSource, "safe.txt"), "fixture");
    await import("node:fs/promises").then(({ symlink }) => symlink("../../outside", join(unsafeSource, "link")));
    execFileSync("tar", ["-C", unsafeSource, "-cf", unsafeTar, "."]);
    const unsafeEncrypted = execFileSync(process.execPath, [cryptoScript, "encrypt", key], { input: await readFile(unsafeTar) });
    await writeFile(unsafeBackup, unsafeEncrypted, { mode: 0o600 });
    assert.throws(() => execFileSync("sh", [restore, unsafeBackup, unsafeTarget], { env, encoding: "utf8" }), /link or special file/);
    await assert.rejects(readFile(unsafeTarget));
  } finally { await rm(root, { recursive: true, force: true }); }
});
