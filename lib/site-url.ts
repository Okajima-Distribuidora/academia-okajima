export function absoluteSiteUrl(path: string) {
  const origin = new URL(process.env.APP_URL || "http://localhost:3334");
  if (!["http:", "https:"].includes(origin.protocol)) {
    throw new Error("APP_URL deve ser uma URL HTTP ou HTTPS.");
  }
  return new URL(path, origin.origin).href;
}
