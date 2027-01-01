# Author exports

`/admin/publishing/exports` provides administrator-only downloads for the latest 250 writing records. The export endpoint checks the active administrator session on every request and sends `Cache-Control: private, no-store` plus `X-Content-Type-Options: nosniff`.

- **Text** and **Markdown** preserve the stored plain-text Unicode and intentional line/stanza breaks, with title/author/date metadata and a SHA-256 checksum of that text revision.
- **Word (.docx)** creates a valid Office Open XML package. It preserves Unicode, blank lines, validated rich marks, safe colours/fonts, heading/alignment, bounded line spacing and indentation where stored, plus a SHA-256 checksum. Urdu paragraphs include right-to-left metadata; display still depends on fonts installed in the receiving word processor.
- **PDF** creates an author-only paginated document with poem title, author/date, embedded script-specific TrueType fonts for Devanagari, Gurmukhi, and Urdu, stanza spacing, alignment, indentation, and a SHA-256 checksum. Each block is split into script runs to avoid PDFKit WOFF2 subset failures. PDFKit has language shaping limits; review exported files before print use. Font sources and license are documented in [assets/fonts/README.md](assets/fonts/README.md).
- **JSON** includes the plain-text representation and validated structured editor JSON, along with status, visibility, author and timestamps. It omits database IDs and password hashes.

The checksum identifies the exported plain-text content; it is not represented as guaranteed legal proof of authorship. These files can contain private or unpublished writing. Save them in a private location. The book studio snapshots selected work into private project entries and provides EPUB, Word, print-PDF, Markdown, and text exports. Rich editor snapshots are retained in the database; manuscript exports currently preserve plain text, stanza spacing, chapter order, and selected page breaks.

## Full author archive

The administrator-only **Download full archive** action packages up to 500 current poem records and up to 500 retained revisions as UTF-8 Markdown and structured JSON, including private/draft status metadata, editor JSON, administrator labels, timestamps, and stored SHA-256 checksums. The combined source limit is 25 MiB; the API denies unauthenticated requests and uses private no-store headers. Media binaries are not bundled and remain available through the separate encrypted host media backup. Keep the downloaded ZIP private.
