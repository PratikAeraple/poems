import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import * as OTPAuth from "otpauth";
import { decryptSecret, encryptSecret, hashToken, safeEqualText } from "../src/lib/crypto";

const prior = process.env.POEMS_TOTP_ENCRYPTION_KEY;
beforeEach(() => { process.env.POEMS_TOTP_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString("base64"); });
afterEach(() => { if (prior === undefined) delete process.env.POEMS_TOTP_ENCRYPTION_KEY; else process.env.POEMS_TOTP_ENCRYPTION_KEY = prior; });

describe("administrator secret and token handling", () => {
  it("encrypts TOTP secrets with authenticated encryption and round-trips", () => {
    const secret = new OTPAuth.Secret().base32;
    const value = encryptSecret(secret);
    assert.equal(value.includes(secret), false);
    assert.equal(decryptSecret(value), secret);
  });
  it("rejects modified ciphertext", () => {
    const value = encryptSecret("JBSWY3DPEHPK3PXP");
    const parts = value.split(".");
    parts[2] = Buffer.alloc(10, 1).toString("base64url");
    assert.throws(() => decryptSecret(parts.join(".")));
  });
  it("stores only a one-way token digest and compares text safely", () => {
    assert.equal(hashToken("session-secret").includes("session-secret"), false);
    assert.equal(hashToken("session-secret").length, 64);
    assert.equal(safeEqualText("a", "a"), true);
    assert.equal(safeEqualText("a", "b"), false);
  });
});
