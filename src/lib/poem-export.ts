import { createHash } from "node:crypto";

export type PoemExportSource = {
  id: string;
  title: string;
  slug: string;
  content: string;
  contentJson?: unknown;
  language: string;
  writingType: string;
  status: string;
  visibility: string;
  originalDate: Date | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export function poemExportRecord(poem: PoemExportSource, author: string) {
  return {
    title: poem.title,
    slug: poem.slug,
    author,
    language: poem.language,
    writingType: poem.writingType,
    status: poem.status,
    visibility: poem.visibility,
    originalDate: poem.originalDate?.toISOString().slice(0, 10) ?? null,
    publishedAt: poem.publishedAt?.toISOString() ?? null,
    createdAt: poem.createdAt.toISOString(),
    updatedAt: poem.updatedAt.toISOString(),
    revisionSha256: createHash("sha256").update(poem.content, "utf8").digest("hex"),
    content: poem.content,
    contentJson: poem.contentJson ?? null,
  };
}

export function poemExportMarkdown(poem: PoemExportSource, author: string) {
  const record = poemExportRecord(poem, author);
  return `# ${record.title}\n\nBy ${record.author}\n\n- Writing type: ${record.writingType}\n- Language: ${record.language}\n- Status: ${record.status}\n- Visibility: ${record.visibility}\n- Original writing date: ${record.originalDate ?? "Not set"}\n- Revision SHA-256: ${record.revisionSha256}\n\n---\n\n${record.content}\n`;
}

export function poemExportText(poem: PoemExportSource, author: string) {
  const record = poemExportRecord(poem, author);
  return `${record.title}\nBy ${record.author}\nWriting type: ${record.writingType}\nLanguage: ${record.language}\nOriginal writing date: ${record.originalDate ?? "Not set"}\nRevision SHA-256: ${record.revisionSha256}\n\n${record.content}\n`;
}
