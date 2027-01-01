/** Links authored in rich writing are restricted to internal poem paths or HTTPS. */
export function normalizeLiteraryLink(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const input = value.trim();
  if (!input || input.length > 2048 || /[\u0000-\u0020\u007f]/.test(input)) return null;
  if (/^\/poems\/[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(input)) return input;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}
