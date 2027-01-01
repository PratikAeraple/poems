import JSZip from "jszip";
import { poemExportMarkdown, poemExportRecord, type PoemExportSource } from "@/lib/poem-export";

export type PoemRevisionArchiveSource = { poemSlug: string; version: number; title: string; content: string; contentJson: unknown; sha256: string; createdAt: Date; administrator: string };

export async function buildPoemArchive(poems: PoemExportSource[], author: string, generatedAt = new Date(), revisions: PoemRevisionArchiveSource[] = []) {
  const zip = new JSZip();
  const manifest: Array<{ title: string; slug: string; status: string; json: string; markdown: string; revisionSha256: string }> = [];
  const revisionsManifest: Array<{ poem: string; version: number; createdAt: string; administrator: string; sha256: string; json: string; markdown: string }> = [];
  for (const poem of poems) {
    const slug = poem.slug.replace(/[^a-z0-9-]/gi, "-").slice(0, 120) || "poem";
    const jsonPath = `poems/${slug}.json`;
    const markdownPath = `poems/${slug}.md`;
    const record = poemExportRecord(poem, author);
    zip.file(jsonPath, JSON.stringify(record, null, 2));
    zip.file(markdownPath, poemExportMarkdown(poem, author));
    manifest.push({ title: poem.title, slug: poem.slug, status: poem.status, json: jsonPath, markdown: markdownPath, revisionSha256: record.revisionSha256 });
  }
  for (const revision of revisions) {
    const slug = revision.poemSlug.replace(/[^a-z0-9-]/gi, "-").slice(0, 120) || "poem";
    const stem = `revisions/${slug}/v${revision.version}`;
    const record = { title: revision.title, author, version: revision.version, createdAt: revision.createdAt.toISOString(), administrator: revision.administrator, revisionSha256: revision.sha256, content: revision.content, contentJson: revision.contentJson ?? null };
    zip.file(`${stem}.json`, JSON.stringify(record, null, 2));
    zip.file(`${stem}.md`, `# ${record.title}\n\nBy ${author}\n\n- Revision: ${record.version}\n- Saved: ${record.createdAt}\n- Saved by: ${record.administrator}\n- Revision SHA-256: ${record.revisionSha256}\n\n---\n\n${record.content}\n`);
    revisionsManifest.push({ poem: revision.poemSlug, version: revision.version, createdAt: record.createdAt, administrator: revision.administrator, sha256: revision.sha256, json: `${stem}.json`, markdown: `${stem}.md` });
  }
  zip.file("manifest.json", JSON.stringify({
    title: "Words by Simran — private author archive",
    generatedAt: generatedAt.toISOString(),
    poemCount: manifest.length,
    entries: manifest,
    revisionCount: revisionsManifest.length,
    revisions: revisionsManifest,
    note: "This export records stored source and checksums; it is not legal proof of authorship.",
  }, null, 2));
  zip.file("README.txt", "Private author archive. Keep unpublished and private writing in a secure location.\nJSON files preserve structured editor content and metadata. Markdown files preserve the stored plain-text lines.\n");
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 4 } });
}
