export function absoluteSiteUrl(path: string) {
  const configuredUrl = process.env.APP_URL?.trim() || "http://localhost:3344";
  const origin = new URL(
    /^[a-z][a-z\d+.-]*:\/\//i.test(configuredUrl)
      ? configuredUrl
      : `https://${configuredUrl}`,
  );
  if (!["http:", "https:"].includes(origin.protocol)) {
    throw new Error("APP_URL deve ser uma URL HTTP ou HTTPS.");
  }
  return new URL(path, origin.origin).href;
}
