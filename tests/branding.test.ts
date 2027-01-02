import test from "node:test";
import assert from "node:assert/strict";
import { defaultBranding, formatSocialLinks, parseBranding } from "../src/lib/branding";

test("legacy branding keeps safe empty social links and valid HTTPS links round-trip", () => {
  const legacy = parseBranding({ siteName: defaultBranding.siteName, authorName: defaultBranding.authorName, tagline: defaultBranding.tagline, introduction: defaultBranding.introduction, biography: defaultBranding.biography, copyrightText: defaultBranding.copyrightText });
  assert.equal(legacy.success, true);
  if (legacy.success) assert.deepEqual(legacy.data.socialLinks, []);
  const parsed = parseBranding({ ...defaultBranding, socialLinksText: "Instagram | https://instagram.com/simran\nWebsite | https://example.org/author" });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.deepEqual(parsed.data.socialLinks, [{ label: "Instagram", url: "https://instagram.com/simran" }, { label: "Website", url: "https://example.org/author" }]);
    assert.equal(formatSocialLinks(parsed.data.socialLinks), "Instagram | https://instagram.com/simran\nWebsite | https://example.org/author");
  }
});

test("branding rejects unsafe, credential-bearing, malformed and excessive social links", () => {
  for (const socialLinksText of ["Instagram | javascript:alert(1)", "Instagram | https://name:secret@example.org", "Not a link", Array.from({ length: 9 }, (_, i) => `Link ${i} | https://example.org/${i}`).join("\n")]) {
    assert.equal(parseBranding({ ...defaultBranding, socialLinksText }).success, false);
  }
});
