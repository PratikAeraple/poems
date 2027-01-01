import JSZip from "jszip";
import { poemExportMarkdown, poemExportRecord, type PoemExportSource } from "@/lib/poem-export";

export async function buildPoemArchive(poems: PoemExportSource[], author: string, generatedAt = new Date()) {
  const zip = new JSZip();
  const manifest: Array<{ title: string; slug: string; status: string; json: string; markdown: string; revisionSha256: string }> = [];
  for (const poem of poems) {
    const slug = poem.slug.replace(/[^a-z0-9-]/gi, "-").slice(0, 120) || "poem";
    const jsonPath = `poems/${slug}.json`;
    const markdownPath = `poems/${slug}.md`;
    const record = poemExportRecord(poem, author);
    zip.file(jsonPath, JSON.stringify(record, null, 2));
    zip.file(markdownPath, poemExportMarkdown(poem, author));
    manifest.push({ title: poem.title, slug: poem.slug, status: poem.status, json: jsonPath, markdown: markdownPath, revisionSha256: record.revisionSha256 });
  }
  zip.file("manifest.json", JSON.stringify({
    title: "Words by Simran — private author archive",
    generatedAt: generatedAt.toISOString(),
    poemCount: manifest.length,
    entries: manifest,
    note: "This export records stored source and checksums; it is not legal proof of authorship.",
  }, null, 2));
  zip.file("README.txt", "Private author archive. Keep unpublished and private writing in a secure location.\nJSON files preserve structured editor content and metadata. Markdown files preserve the stored plain-text lines.\n");
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 4 } });
}
