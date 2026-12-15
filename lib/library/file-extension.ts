const mimeExtensions: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    "pptx",
  "application/zip": "zip",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "text/plain": "txt",
  "text/csv": "csv",
};

export function libraryFileExtension(
  fileName?: string | null,
  mime?: string | null,
) {
  const extension = fileName?.trim().match(/\.([a-z0-9]+)$/i)?.[1];
  if (extension) return extension.toLowerCase();
  const type = mime?.split(";")[0].trim().toLowerCase() ?? "";
  return Object.hasOwn(mimeExtensions, type) ? mimeExtensions[type] : null;
}
