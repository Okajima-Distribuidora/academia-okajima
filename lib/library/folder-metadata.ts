import type { LibraryFile } from "./contracts";

// These are the same current, public documents shown in the library catalog.
// Metadata is derived rather than persisted so version changes cannot leave stale totals.
export function libraryFolderMetadata(
  files: Iterable<LibraryFile>,
  folderModifiedAt: string | null = null,
) {
  const counted = new Set<number>();
  let bytes = 0;
  let modifiedTime = folderModifiedAt ? Date.parse(folderModifiedAt) : NaN;
  let modifiedAt = Number.isFinite(modifiedTime)
    ? new Date(modifiedTime).toISOString()
    : null;
  if (!modifiedAt) modifiedTime = -Infinity;
  for (const file of files) {
    if (
      counted.has(file.id) ||
      !file.active ||
      file.privacy !== "public" ||
      file.archived ||
      !file.versionId ||
      !file.title.trim() ||
      file.publicationIssues?.length
    )
      continue;
    counted.add(file.id);
    bytes += file.bytes;
    // Prefer actual edits, including classification/description changes. Older
    // imported documents may only have the document timestamp.
    const modified = file.modifiedAt ?? file.updatedAt;
    const time = modified ? Date.parse(modified) : NaN;
    if (Number.isFinite(time) && time > modifiedTime) {
      modifiedTime = time;
      modifiedAt = new Date(time).toISOString();
    }
  }
  return { count: counted.size, bytes, modifiedAt };
}
