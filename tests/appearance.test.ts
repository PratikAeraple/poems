import assert from "node:assert/strict";
import { test } from "node:test";
import { appearanceStyles, defaultAppearance, parseAppearance } from "../src/lib/appearance";

test("appearance settings accept bounded colors, fonts, widths, and explicit theme preference", () => {
  const parsed = parseAppearance({ ...defaultAppearance, readingWidth: "880", siteWidth: "1280", defaultTheme: "dark" });
  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  const styles = appearanceStyles(parsed.data);
  assert.match(styles, /:root\[data-theme="light"\]/);
  assert.match(styles, /--reading-width:880px/);
  assert.match(styles, /--site-width:1280px/);
  assert.match(styles, /--reading-font:"Georgia",Georgia,serif/);
  assert.match(styles, /--heading-font:"Cormorant Garamond",Georgia,serif/);
  assert.match(styles, /--reading-line-height:1\.85/);
});

test("older saved appearance records receive safe typography defaults", () => {
  const olderAppearance = { ...defaultAppearance } as Partial<typeof defaultAppearance>;
  delete olderAppearance.headingFont;
  delete olderAppearance.readingLineHeight;
  const parsed = parseAppearance(olderAppearance);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.headingFont, "Cormorant Garamond");
    assert.equal(parsed.data.readingLineHeight, 1.85);
    assert.equal(parsed.data.homepageLayout, "editorial");
  }
});

test("homepage section ordering is allowlisted and defaults for legacy settings", () => {
  const parsed = parseAppearance({ ...defaultAppearance, homepageLayout: "recent-first" });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.homepageLayout, "recent-first");
  assert.equal(parseAppearance({ ...defaultAppearance, homepageLayout: "arbitrary" }).success, false);
});

test("appearance settings allow self-hosted literary and interface typefaces", () => {
  const parsed = parseAppearance({ ...defaultAppearance, readingFont: "Merriweather", bodyFont: "Inter" });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.match(appearanceStyles(parsed.data), /--reading-font:"Merriweather",Georgia,serif/);
    assert.match(appearanceStyles(parsed.data), /--site-font:"Inter",sans-serif/);
  }
});

test("appearance input rejects CSS injection, unsupported font names, and out-of-range widths", () => {
  assert.equal(parseAppearance({ ...defaultAppearance, light: { ...defaultAppearance.light, paper: "red;url(https://example.invalid)" } }).success, false);
  assert.equal(parseAppearance({ ...defaultAppearance, readingFont: "url(javascript:alert(1))" }).success, false);
  assert.equal(parseAppearance({ ...defaultAppearance, headingFont: "url(javascript:alert(1))" }).success, false);
  assert.equal(parseAppearance({ ...defaultAppearance, readingLineHeight: "7" }).success, false);
  assert.equal(parseAppearance({ ...defaultAppearance, siteWidth: "5000" }).success, false);
});
