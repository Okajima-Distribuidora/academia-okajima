"use client";

import { validateUploadMetadata } from "./rules";

export const LIBRARY_THUMBNAIL_WIDTH = 1200;
export const LIBRARY_THUMBNAIL_HEIGHT = 675;

export async function prepareLibraryThumbnail(file: File): Promise<File> {
  validateUploadMetadata("cover", file.type, file.size);
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(
      "Não foi possível abrir a imagem. Selecione um JPEG, PNG ou WebP válido.",
    );
  }
  const canvas = document.createElement("canvas");
  try {
    canvas.width = LIBRARY_THUMBNAIL_WIDTH;
    canvas.height = LIBRARY_THUMBNAIL_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("Não foi possível preparar a miniatura neste navegador.");
    const scale = Math.max(
      canvas.width / image.width,
      canvas.height / image.height,
    );
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    // Match object-cover object-top: preserve proportions and the top of the image.
    context.drawImage(
      image,
      (canvas.width - image.width * scale) / 2,
      0,
      image.width * scale,
      image.height * scale,
    );
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (value) =>
          value
            ? resolve(value)
            : reject(new Error("Não foi possível preparar a miniatura.")),
        "image/webp",
        0.9,
      );
    });
    validateUploadMetadata("cover", blob.type, blob.size);
    const extension = blob.type === "image/webp" ? "webp" : "png";
    return new File(
      [blob],
      `${file.name.replace(/\.[^.]+$/, "")}.${extension}`,
      { type: blob.type },
    );
  } finally {
    image.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
