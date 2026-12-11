import { fileURLToPath } from "node:url";
import sharp from "sharp";

// Bake the approved grid once instead of assembling 61 images in the browser.
// Run from any directory: node scripts/generate-login-background.mjs
const directory = new URL("../public/images/login/", import.meta.url);
const width = 3072;
const height = 1728;
const gap = 15;
const layers = [];

async function tile(filename, row, column, span = 1) {
  const left = Math.round((column * (width + gap)) / 8);
  const top = Math.round((row * (height + gap)) / 8);
  const tileWidth =
    Math.round(((column + span) * (width + gap)) / 8 - gap) - left;
  const tileHeight =
    Math.round(((row + span) * (height + gap)) / 8 - gap) - top;
  const mask = Buffer.from(
    `<svg width="${tileWidth}" height="${tileHeight}"><rect width="100%" height="100%" rx="${span === 2 ? 15 : 10}" fill="white" opacity="${span === 2 ? 0.8 : 0.65}"/></svg>`,
  );
  const input = await sharp(fileURLToPath(new URL(filename, directory)))
    .resize(tileWidth, tileHeight, { fit: "cover" })
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .webp({ quality: 90 })
    .toBuffer();
  layers.push({ input, left, top });
}

for (let index = 0; index < 64; index++) {
  const row = Math.floor(index / 8);
  const column = index % 8;
  if ((row === 3 || row === 4) && (column === 3 || column === 4)) continue;
  await tile(`thumb-${((index * 7) % 24) + 1}.webp`, row, column);
}
await tile("institucional.webp", 3, 3, 2);

const result = await sharp({
  create: {
    width,
    height,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(layers)
  .webp({ quality: 72, alphaQuality: 80, effort: 6 })
  .toFile(fileURLToPath(new URL("mosaic.webp", directory)));
console.log(
  `Login mosaic: ${result.width}×${result.height}, ${result.size} bytes`,
);
