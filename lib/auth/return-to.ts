const internalOrigin = "https://academia.internal";

export function safeReturnTo(value: unknown): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\x00-\x1f\x7f]/.test(value)
  )
    return "/";
  try {
    const url = new URL(value, internalOrigin);
    const path = decodeURIComponent(url.pathname);
    if (
      url.origin !== internalOrigin ||
      path.startsWith("//") ||
      /[\\\x00-\x1f\x7f]/.test(path) ||
      /^\/(?:login|api|auth|_next)(?:\/|$)/i.test(path)
    )
      return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

export function loginHref(returnTo: unknown) {
  const destination = safeReturnTo(returnTo);
  return destination === "/"
    ? "/login"
    : `/login?${new URLSearchParams({ returnTo: destination })}`;
}
