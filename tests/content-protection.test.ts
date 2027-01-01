import test from "node:test";
import assert from "node:assert/strict";
import { contentProtectionPreset, defaultContentProtection, parseContentProtection } from "../src/lib/content-protection";

test("maximum protection defaults to bounded public-content deterrence", () => {
  assert.equal(defaultContentProtection.preset, "maximum");
  assert.equal(defaultContentProtection.enabled, true);
  assert.equal(defaultContentProtection.blockCopy, true);
  assert.equal(defaultContentProtection.restrictPrinting, true);
  assert.equal(defaultContentProtection.watermarkOpacity, 0.07);
  assert.equal(defaultContentProtection.concealWhenHidden, false);
});

test("standard and strict presets resolve consistently", () => {
  const standard = contentProtectionPreset(defaultContentProtection, "standard");
  const strict = contentProtectionPreset(defaultContentProtection, "strict");
  assert.equal(standard.blockCopy, false);
  assert.equal(standard.restrictPrinting, false);
  assert.equal(strict.blockCopy, true);
  assert.equal(strict.concealWhenHidden, false);
});

test("protection settings reject unsafe opacity, rotation and oversized watermark text", () => {
  const invalidOpacity = parseContentProtection({ ...defaultContentProtection, preset: "custom", watermarkOpacity: 0.8 });
  const invalidRotation = parseContentProtection({ ...defaultContentProtection, preset: "custom", watermarkRotation: 120 });
  const invalidText = parseContentProtection({ ...defaultContentProtection, preset: "custom", watermarkText: "x".repeat(161) });
  assert.equal(invalidOpacity.success, false);
  assert.equal(invalidRotation.success, false);
  assert.equal(invalidText.success, false);
});

test("maximum preset cannot be weakened by submitted checkbox values", () => {
  const parsed = parseContentProtection({ ...defaultContentProtection, preset: "maximum", blockCopy: false, restrictPrinting: false });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.blockCopy, true);
    assert.equal(parsed.data.restrictPrinting, true);
    assert.equal(parsed.data.concealWhenHidden, false);
  }
});
