import "server-only";
import sharp from "sharp";
import { thumbnailFileError } from "@/lib/studio/content/thumbnail-upload";

export async function uploadVimeoThumbnail(videoId: string, file: File) {
  const error = thumbnailFileError(file);
  if (error) throw new Error(error);
  if (!/^\d{6,12}$/.test(videoId)) throw new Error("Vídeo inválido.");
  const token = process.env.VIMEO_ACCESS_TOKEN;
  if (!token) throw new Error("O envio de miniaturas não está configurado.");
  let image: Buffer;
  try {
    const source = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 40_000_000,
    });
    const metadata = await source.metadata();
    if (
      !["jpeg", "png"].includes(metadata.format ?? "") ||
      (metadata.pages ?? 1) > 1
    )
      throw new Error();
    image = await source
      .rotate()
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 95 })
      .toBuffer();
  } catch {
    throw new Error("Imagem inválida. Envie um JPG ou PNG estático.");
  }
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.vimeo.*+json;version=3.4",
    "Content-Type": "application/json",
  };
  const created = await fetch(
    `https://api.vimeo.com/videos/${videoId}/pictures`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ active: false }),
      cache: "no-store",
    },
  );
  if (!created.ok)
    throw new Error("Não foi possível criar a miniatura no Vimeo.");
  const picture = (await created.json()) as { uri?: string; link?: string };
  if (
    !picture.uri ||
    !new RegExp(`^/videos/${videoId}/pictures/\\d+$`).test(picture.uri) ||
    !picture.link
  )
    throw new Error("Resposta inválida do Vimeo.");
  const uploadUrl = new URL(picture.link);
  if (
    uploadUrl.protocol !== "https:" ||
    uploadUrl.username ||
    uploadUrl.password ||
    !["vimeo.com", "vimeocdn.com"].some(
      (host) =>
        uploadUrl.hostname === host || uploadUrl.hostname.endsWith(`.${host}`),
    )
  )
    throw new Error("Destino de envio inválido.");
  // Only signed upload URL receives bytes; API credentials stay on api.vimeo.com.
  const uploaded = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "image/jpeg" },
    body: new Uint8Array(image),
    redirect: "error",
  });
  if (!uploaded.ok) {
    await fetch(`https://api.vimeo.com${picture.uri}`, {
      method: "DELETE",
      headers,
    }).catch(() => undefined);
    throw new Error(
      "Não foi possível enviar a imagem ao Vimeo. A miniatura atual foi mantida.",
    );
  }
  const activated = await fetch(`https://api.vimeo.com${picture.uri}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ active: true }),
  });
  if (!activated.ok)
    throw new Error(
      "A imagem foi enviada, mas o Vimeo não confirmou a ativação. Tente novamente.",
    );
}
