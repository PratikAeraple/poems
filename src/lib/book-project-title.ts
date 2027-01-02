const MAX_BOOK_PROJECT_TITLE_LENGTH = 180;
const COPY_SUFFIX = " (copy)";

/** Keep duplicated titles within PostgreSQL's 180-character limit without splitting Unicode code points. */
export function duplicateBookProjectTitle(title: string) {
  const available = MAX_BOOK_PROJECT_TITLE_LENGTH - Array.from(COPY_SUFFIX).length;
  return `${Array.from(title).slice(0, available).join("")}${COPY_SUFFIX}`;
}
