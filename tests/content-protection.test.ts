import test from "node:test";
import assert from "node:assert/strict";
import { contentProtectionPreset, defaultContentProtection, effectivePoemProtection, parseContentProtection, parsePoemProtectionOverride } from "../src/lib/content-protection";

test("maximum protection defaults to bounded public-content deterrence", () => {
  assert.equal(defaultContentProtection.preset, "maximum");
  assert.equal(defaultContentProtection.enabled, true);
  assert.equal(defaultContentProtection.blockCopy, true);
  assert.equal(defaultContentProtection.restrictPrinting, true);
  assert.equal(defaultContentProtection.watermarkOpacity, 0.07);
  assert.equal(defaultContentProtection.watermarkColor, "#806452");
  assert.equal(defaultContentProtection.watermarkFontSize, 16);
  assert.equal(defaultContentProtection.watermarkHorizontalSpacing, 60);
  assert.equal(defaultContentProtection.watermarkVerticalSpacing, 42);
  assert.equal(defaultContentProtection.concealWhenHidden, false);
  assert.equal(defaultContentProtection.sessionWatermarkEnabled, false);
  assert.equal(defaultContentProtection.logProtectionEvents, true);
});

test("standard and strict presets resolve consistently", () => {
  const standard = contentProtectionPreset(defaultContentProtection, "standard");
  const strict = contentProtectionPreset(defaultContentProtection, "strict");
  assert.equal(standard.blockCopy, false);
  assert.equal(standard.restrictPrinting, false);
  assert.equal(strict.blockCopy, true);
  assert.equal(strict.concealWhenHidden, false);
});

test("protection settings reject unsafe opacity, rotation, watermark styling and oversized text", () => {
  const invalidOpacity = parseContentProtection({ ...defaultContentProtection, preset: "custom", watermarkOpacity: 0.8 });
  const invalidRotation = parseContentProtection({ ...defaultContentProtection, preset: "custom", watermarkRotation: 120 });
  const invalidText = parseContentProtection({ ...defaultContentProtection, preset: "custom", watermarkText: "x".repeat(161) });
  const invalidColor = parseContentProtection({ ...defaultContentProtection, preset: "custom", watermarkColor: "red; background:url(x)" });
  const invalidFontSize = parseContentProtection({ ...defaultContentProtection, preset: "custom", watermarkFontSize: 37 });
  const invalidSpacing = parseContentProtection({ ...defaultContentProtection, preset: "custom", watermarkHorizontalSpacing: 181 });
  assert.equal(invalidOpacity.success, false);
  assert.equal(invalidRotation.success, false);
  assert.equal(invalidText.success, false);
  assert.equal(invalidColor.success, false);
  assert.equal(invalidFontSize.success, false);
  assert.equal(invalidSpacing.success, false);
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

test("consented protection-event collection can be disabled without changing poem deterrence", () => {
  const disabled = parseContentProtection({ ...defaultContentProtection, preset: "custom", logProtectionEvents: false });
  assert.equal(disabled.success, true);
  if (disabled.success) {
    assert.equal(disabled.data.logProtectionEvents, false);
    assert.equal(disabled.data.blockCopy, true);
  }
});

test("older stored protection settings retain custom values and receive the event-log default", () => {
  const { logProtectionEvents: _unused, ...olderSettings } = defaultContentProtection;
  void _unused;
  const parsed = parseContentProtection({ ...olderSettings, watermarkText: "© {author} · personal site" });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.logProtectionEvents, true);
    assert.equal(parsed.data.sessionWatermarkEnabled, false);
    assert.equal(parsed.data.watermarkText, "© {author} · personal site");
    assert.equal(parsed.data.watermarkColor, "#806452");
    assert.equal(parsed.data.watermarkFontSize, 16);
    assert.equal(parsed.data.watermarkHorizontalSpacing, 60);
    assert.equal(parsed.data.watermarkVerticalSpacing, 42);
  }
});

test("session watermarking can be enabled without exposing identifying data in the setting", () => {
  const parsed = parseContentProtection({ ...defaultContentProtection, preset: "custom", sessionWatermarkEnabled: true });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.sessionWatermarkEnabled, true);
  const oldOverride = {
    enabled: true, disableSelection: true, blockContextMenu: true, blockCopy: true,
    blockDrag: true, restrictPrinting: true, restrictBrowserSave: true,
    watermarkEnabled: true, repeatedWatermark: true, concealWhenHidden: false,
  };
  assert.equal(effectivePoemProtection(defaultContentProtection, oldOverride).sessionWatermarkEnabled, false);
});

test("poem-level protection inherits site policy until a valid per-poem override is saved", () => {
  const inherited = effectivePoemProtection(defaultContentProtection, null);
  assert.equal(inherited, defaultContentProtection);
  const overridden = effectivePoemProtection(defaultContentProtection, {
    enabled: true, disableSelection: false, blockContextMenu: false, blockCopy: false,
    blockDrag: true, restrictPrinting: true, restrictBrowserSave: true,
    watermarkEnabled: true, repeatedWatermark: false, concealWhenHidden: false,
    watermarkText: "© {author} · selected poem", watermarkOpacity: 0.11, watermarkRotation: -20,
    watermarkColor: "#733d46", watermarkFontSize: 20, watermarkHorizontalSpacing: 90, watermarkVerticalSpacing: 50,
    warningMessage: "Please share this poem's original link.",
  });
  assert.equal(overridden.preset, "custom");
  assert.equal(overridden.blockCopy, false);
  assert.equal(overridden.restrictPrinting, true);
  assert.equal(overridden.watermarkText, "© {author} · selected poem");
  assert.equal(overridden.watermarkOpacity, 0.11);
  assert.equal(overridden.watermarkRotation, -20);
  assert.equal(overridden.watermarkColor, "#733d46");
  assert.equal(overridden.watermarkFontSize, 20);
  assert.equal(overridden.watermarkHorizontalSpacing, 90);
  assert.equal(overridden.watermarkVerticalSpacing, 50);
  assert.equal(overridden.warningMessage, "Please share this poem's original link.");
  assert.equal(effectivePoemProtection(defaultContentProtection, { enabled: true, watermarkOpacity: 0.9 }), defaultContentProtection);
  assert.equal(effectivePoemProtection(defaultContentProtection, { enabled: "yes" }), defaultContentProtection);
  const invalidOverride = parsePoemProtectionOverride({ enabled: true, disableSelection: true, blockContextMenu: true, blockCopy: true, blockDrag: true, restrictPrinting: true, restrictBrowserSave: true, watermarkEnabled: true, repeatedWatermark: true, concealWhenHidden: false, watermarkColor: "rgb(0 0 0)", watermarkFontSize: 40 });
  assert.equal(invalidOverride.success, false);
});
