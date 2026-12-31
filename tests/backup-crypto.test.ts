import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

let directory = "";
let keyPath = "";
before(() => { directory = mkdtempSync(join(tmpdir(), "poems-backup-test-")); keyPath = join(directory, "key"); writeFileSync(keyPath, Buffer.alloc(32, 7).toString("hex"), { mode: 0o600 }); });
after(() => rmSync(directory, { recursive: true, force: true }));

describe("encrypted backup stream", () => {
  it("authenticates and decrypts a streamed archive", () => {
    const payload = Buffer.from("synthetic postgres archive bytes\n".repeat(1000));
    const encrypted = spawnSync(process.execPath, ["scripts/backup-crypto.mjs", "encrypt", keyPath], { input: payload });
    assert.equal(encrypted.status, 0, encrypted.stderr.toString());
    assert.equal(encrypted.stdout.subarray(0, 8).toString(), "POEMSBK1");
    const decrypted = spawnSync(process.execPath, ["scripts/backup-crypto.mjs", "decrypt", keyPath], { input: encrypted.stdout });
    assert.equal(decrypted.status, 0, decrypted.stderr.toString());
    assert.deepEqual(decrypted.stdout, payload);
  });
  it("rejects a modified encrypted snapshot", () => {
    const encrypted = spawnSync(process.execPath, ["scripts/backup-crypto.mjs", "encrypt", keyPath], { input: Buffer.from("owner writing fixture") });
    const changed = Buffer.from(encrypted.stdout); changed[22] ^= 0x10;
    const decrypted = spawnSync(process.execPath, ["scripts/backup-crypto.mjs", "decrypt", keyPath], { input: changed });
    assert.notEqual(decrypted.status, 0);
  });
});
