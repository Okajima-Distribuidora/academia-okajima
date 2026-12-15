// Transfer accounts for 95%; server validation and publication must finish
// before the overall operation can reach 100%.
export function libraryTransferProgress(
  completedBytes: number,
  currentBytes: number,
  totalBytes: number,
) {
  if (totalBytes <= 0) return 0;
  return Math.floor(
    Math.min(1, Math.max(0, (completedBytes + currentBytes) / totalBytes)) * 95,
  );
}
