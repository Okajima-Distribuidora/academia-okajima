"use client";

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { saveThemePreference } from "@/lib/theme/actions";
import { createBackgroundThemeSaver } from "@/lib/theme/background-save";
import {
  type ResolvedTheme,
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE,
  type Theme,
} from "@/lib/theme/contracts";

export { isAcademiaTheme, type Theme } from "@/lib/theme/contracts";

interface AcademiaThemeContextValue {
  mounted: boolean;
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
}

const AcademiaThemeContext = createContext<AcademiaThemeContextValue | null>(
  null,
);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(theme: Theme, resolvedTheme: ResolvedTheme) {
  const root = document.documentElement;

  root.classList.toggle("dark", resolvedTheme === "dark");
  root.style.colorScheme = resolvedTheme;
  root.dataset.theme = theme;
}

function getServerResolvedThemeSnapshot(): ResolvedTheme {
  return "light";
}

function getMountedSnapshot() {
  return true;
}

function getServerMountedSnapshot() {
  return false;
}

function subscribeSystemTheme(callback: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  media.addEventListener("change", callback);

  return () => media.removeEventListener("change", callback);
}

function subscribeMounted() {
  return () => {};
}

function rememberVisitorTheme(theme: Theme) {
  // Cookie access can be disabled by the browser; theme controls still work.
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${THEME_COOKIE}=${theme}; Path=/; Max-Age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
  } catch {
    // Best effort, just like account persistence.
  }
}

export function ThemeProvider({
  children,
  initialTheme,
  userId,
}: {
  children: React.ReactNode;
  initialTheme: Theme;
  userId?: string;
}) {
  const mounted = useSyncExternalStore(
    subscribeMounted,
    getMountedSnapshot,
    getServerMountedSnapshot,
  );
  const [theme, updateTheme] = useState(initialTheme);
  const saveInBackground = useMemo(
    () =>
      createBackgroundThemeSaver(async (nextTheme) => {
        if (userId) await saveThemePreference(userId, nextTheme);
      }),
    [userId],
  );
  const systemTheme = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemTheme,
    getServerResolvedThemeSnapshot,
  );
  const resolvedTheme = theme === "system" ? systemTheme : theme;

  useEffect(() => {
    if (!mounted) return;

    applyTheme(theme, resolvedTheme);
    rememberVisitorTheme(theme);
  }, [mounted, resolvedTheme, theme]);

  const setTheme = useCallback(
    (nextTheme: Theme) => {
      applyTheme(
        nextTheme,
        nextTheme === "system" ? getSystemTheme() : nextTheme,
      );
      rememberVisitorTheme(nextTheme);
      updateTheme(nextTheme);
      // The visual update is synchronous. No pending UI, refresh or rollback.
      startTransition(() => saveInBackground(nextTheme));
    },
    [saveInBackground],
  );

  const value = useMemo(
    () => ({ mounted, theme, resolvedTheme, setTheme }),
    [mounted, resolvedTheme, setTheme, theme],
  );

  return (
    <AcademiaThemeContext.Provider value={value}>
      {children}
    </AcademiaThemeContext.Provider>
  );
}

export function useAcademiaTheme() {
  const context = useContext(AcademiaThemeContext);

  if (!context) {
    throw new Error("useAcademiaTheme must be used within ThemeProvider");
  }

  return context;
}
