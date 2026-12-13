import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { NavigationFeedbackProvider } from "@/components/navigation/navigation-feedback";
import { AppQueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/theme-provider";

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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-dvh flex-col">
        <Analytics />
        <AppQueryProvider>
          <ThemeProvider><NavigationFeedbackProvider>{children}</NavigationFeedbackProvider></ThemeProvider>
        </AppQueryProvider>
      </body>
    </html>
  );
}
