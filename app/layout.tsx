import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import "lenis/dist/lenis.css";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { NavigationFeedbackProvider } from "@/components/navigation/navigation-feedback";
import { AppQueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { getCurrentUser } from "@/lib/auth/session";
import {
  initialTheme,
  SYSTEM_THEME_SCRIPT,
  THEME_COOKIE,
} from "@/lib/theme/contracts";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Academia Okajima", template: "%s | Academia Okajima" },
  description: "Seu espaço de aprendizado na Academia Okajima.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [user, cookieStore] = await Promise.all([getCurrentUser(), cookies()]);
  const theme = initialTheme(user, cookieStore.get(THEME_COOKIE)?.value);
  return (
    <html
      lang="pt-BR"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      data-theme={theme}
      style={{ colorScheme: theme === "dark" ? "dark" : "light" }}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased${theme === "dark" ? " dark" : ""}`}
    >
      <head>
        {theme === "system" && (
          <script dangerouslySetInnerHTML={{ __html: SYSTEM_THEME_SCRIPT }} />
        )}
      </head>
      <body className="flex min-h-dvh flex-col">
        <Analytics />
        <AppQueryProvider>
          <ThemeProvider
            key={user?.id ?? "visitor"}
            initialTheme={theme}
            userId={user?.id}
          >
            <NavigationFeedbackProvider>{children}</NavigationFeedbackProvider>
          </ThemeProvider>
        </AppQueryProvider>
      </body>
    </html>
  );
}
