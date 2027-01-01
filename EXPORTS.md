# Author exports

`/admin/publishing/exports` provides administrator-only downloads for the latest 250 writing records. The export endpoint checks the active administrator session on every request and sends `Cache-Control: private, no-store` plus `X-Content-Type-Options: nosniff`.

- **Text** and **Markdown** preserve the stored plain-text Unicode and intentional line/stanza breaks, with title/author/date metadata and a SHA-256 checksum of that text revision.
- **JSON** includes the plain-text representation and validated structured editor JSON, along with status, visibility, author and timestamps. It omits database IDs and password hashes.

The checksum identifies the exported plain-text content; it is not represented as guaranteed legal proof of authorship. These files can contain private or unpublished writing. Save them in a private location. Bulk archives, DOCX, full manuscript generation and media export are not part of this feature yet.
