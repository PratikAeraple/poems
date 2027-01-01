import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readVerifiedBackupStatus } from "../src/lib/operations-status";

test("backup status accepts only a bounded verified metadata record", async () => {
  const directory = await mkdtemp(join(tmpdir(), "poems-ops-"));
  const path = join(directory, "backup-status.json");
  try {
    await writeFile(path, JSON.stringify({ status: "verified", verifiedAt: "2027-01-01T08:00:00.000Z", file: "poems-20270101T030000-0500.dump.enc", bytes: 100 }));
    assert.equal((await readVerifiedBackupStatus(path))?.bytes, 100);
    await writeFile(path, JSON.stringify({ status: "verified", verifiedAt: "2027-01-01T08:00:00.000Z", file: "poems-20270101T030000-0500.dump.enc", bytes: 100, mediaFile: "poems-media-20270101T030000-0500.tar.enc", mediaBytes: 250 }));
    assert.equal((await readVerifiedBackupStatus(path))?.mediaBytes, 250);
    await writeFile(path, JSON.stringify({ status: "verified", verifiedAt: "2027-01-01T08:00:00.000Z", file: "poems-20270101T030000-0500.dump.enc", bytes: 100, mediaFile: "../../image.png", mediaBytes: 250 }));
    assert.equal(await readVerifiedBackupStatus(path), null);
    await writeFile(path, JSON.stringify({ status: "verified", verifiedAt: "2027-01-01T08:00:00.000Z", file: "../../secret", bytes: 100 }));
    assert.equal(await readVerifiedBackupStatus(path), null);
    await writeFile(path, "x".repeat(4097));
    assert.equal(await readVerifiedBackupStatus(path), null);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
