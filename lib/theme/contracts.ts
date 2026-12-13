export type Theme = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_COOKIE = "academia-okajima-theme";
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isAcademiaTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

export function defaultTheme(value: unknown): Theme {
  return isAcademiaTheme(value) ? value : "light";
}

export function initialTheme(
  user: { themePreference?: Theme } | null,
  visitorCookie: unknown,
): Theme {
  // A visitor's choice must never become another account's preference.
  return user
    ? defaultTheme(user.themePreference)
    : defaultTheme(visitorCookie);
}

// Runs in <head>, before body paint. Only the explicit System option needs JS.
export const SYSTEM_THEME_SCRIPT = `(()=>{const r=document.documentElement;if(r.dataset.theme!=="system")return;const t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";r.classList.toggle("dark",t==="dark");r.style.colorScheme=t})()`;
