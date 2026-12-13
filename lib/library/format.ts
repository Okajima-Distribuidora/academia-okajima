/** Binary file sizes, localized for the academy, with at most one decimal. */
export function formatLibraryBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";

  const kb = 1024;
  const mb = kb ** 2;
  const gb = kb ** 3;
  const [value, unit]: [number, string] =
    bytes >= gb
      ? [bytes / gb, "GB"]
      : bytes >= mb
        ? [bytes / mb, "MB"]
        : [Math.ceil(bytes / kb), "KB"];

  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${unit}`;
}
