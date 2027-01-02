import { unlink } from "node:fs/promises";
import path from "node:path";

const storedAvatarPattern = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;

export function isStoredReaderAvatar(value: string | null | undefined): value is string {
  return Boolean(value && storedAvatarPattern.test(value));
}

export async function removeStoredReaderAvatar(value: string | null | undefined) {
  if (!isStoredReaderAvatar(value)) return false;
  const root = path.resolve(/* turbopackIgnore: true */ process.env.POEMS_MEDIA_ROOT ?? "/app/media");
  await unlink(path.join(/* turbopackIgnore: true */ root, value)).catch(() => undefined);
  return true;
}
