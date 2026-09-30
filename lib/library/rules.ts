export const LIBRARY_MAX_BYTES = 100 * 1024 * 1024;
export const LIBRARY_COVER_MAX_BYTES = 5 * 1024 * 1024;
export const LIBRARY_COVER_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export function retainedVersionIds(
  versions: { id: string; number: number }[],
  nextId: string,
  previousId: string | null,
) {
  const keep = new Set([nextId]);
  if (previousId && versions.some((v) => v.id === previousId))
    keep.add(previousId);
  for (const version of [...versions].sort((a, b) => b.number - a.number)) {
    if (keep.size === 3) break;
    keep.add(version.id);
  }
  return keep;
}
export function validateUploadMetadata(
  kind: string,
  mime: string,
  bytes: number,
) {
  const limit = kind === "pdf" ? LIBRARY_MAX_BYTES : LIBRARY_COVER_MAX_BYTES;
  if (!Number.isInteger(bytes) || bytes <= 0 || bytes > limit)
    throw new Error(`O arquivo deve ter até ${limit / 1024 / 1024} MB.`);
  if (
    kind === "pdf"
      ? mime !== "application/pdf"
      : kind !== "cover" || !LIBRARY_COVER_TYPES.some((t) => t === mime)
  )
    throw new Error("Formato de arquivo não permitido.");
}
