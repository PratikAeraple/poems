import { z } from "zod";

export const mediaFolderSchema = z.string().trim().max(60).regex(
  /^(?:[\p{L}\p{N}][\p{L}\p{N}\p{M} ._'-]*)?$/u,
  "Use a folder name that starts with a letter or number and contains only letters, numbers, spaces, periods, underscores, apostrophes, or hyphens.",
);
