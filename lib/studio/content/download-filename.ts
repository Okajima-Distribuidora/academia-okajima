export function videoDownloadDisposition(
  title: string,
  extension: "mp4" | "jpg" | "png" | "webp" = "mp4",
) {
  const name =
    title
      .normalize("NFC")
      .replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, "_")
      .trim()
      .replace(/[. ]+$/g, "")
      .slice(0, 100) || "video";
  const filename = `${name}.${extension}`;
  const fallback = filename.normalize("NFKD").replace(/[^\x20-\x7e]/g, "");
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
