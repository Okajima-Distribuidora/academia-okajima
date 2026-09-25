import "server-only";

import { z } from "zod";

const downloadsSchema = z.object({
  download: z
    .array(
      z.object({
        link: z.string().url(),
        type: z.string(),
        width: z.number().nullish(),
        height: z.number().nullish(),
        size: z.number().nullish(),
      }),
    )
    .nullish(),
});

export async function getVimeoDownload(videoId: string, signal?: AbortSignal) {
  const token = process.env.VIMEO_ACCESS_TOKEN;
  if (!token || !/^\d{6,12}$/.test(videoId))
    throw new Error("Download indisponível.");
  const response = await fetch(
    `https://api.vimeo.com/videos/${videoId}?fields=download`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.vimeo.*+json;version=3.4",
      },
      cache: "no-store",
      signal,
    },
  );
  if (!response.ok)
    throw new Error("Não foi possível consultar o download no Vimeo.");
  const { download } = downloadsSchema.parse(await response.json());
  return (
    download
      ?.filter(
        (file) =>
          file.type === "video/mp4" && new URL(file.link).protocol === "https:",
      )
      .sort(
        (a, b) =>
          (b.width ?? 0) * (b.height ?? 0) - (a.width ?? 0) * (a.height ?? 0) ||
          (b.size ?? 0) - (a.size ?? 0),
      )[0] ?? null
  );
}
