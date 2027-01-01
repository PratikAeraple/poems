import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRssFeed, escapeXml } from "../src/lib/rss";

test("RSS escapes XML fields, links only to public poem URLs and includes excerpts rather than poem bodies", () => {
  const xml = buildRssFeed({
    baseUrl: "https://poems.example/",
    siteName: "Words & <Simran>",
    authorName: "Simran's writing",
    introduction: "A <private-looking> description",
    generatedAt: new Date("2027-01-01T12:00:00.000Z"),
    poems: [{ title: "A title & more", slug: "a-title", excerpt: "Approved excerpt <one>", publishedAt: new Date("2027-01-01T10:00:00.000Z") }],
  });
  assert.match(xml, /Words &amp; &lt;Simran&gt;/);
  assert.match(xml, /https:\/\/poems\.example\/poems\/a-title/);
  assert.match(xml, /Approved excerpt &lt;one&gt;/);
  assert.match(xml, /Simran&apos;s writing/);
  assert.doesNotMatch(xml, /<content:encoded>|A full poem body/);
  assert.equal(escapeXml('"&<>\''), "&quot;&amp;&lt;&gt;&apos;");
});

test("RSS omits empty excerpts instead of exposing complete poem text", () => {
  const xml = buildRssFeed({ baseUrl: "https://poems.example", siteName: "Words", authorName: "Simran", introduction: "Writing", generatedAt: new Date(0), poems: [{ title: "Untitled excerpt", slug: "no-excerpt", excerpt: null, publishedAt: null }] });
  assert.doesNotMatch(xml, /<description><\/description>/);
  assert.doesNotMatch(xml, /content:encoded/);
  assert.match(xml, /<item>/);
});
