import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { Geist_Mono, IBM_Plex_Sans_Arabic, Instrument_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { DirectionProvider } from "@/components/direction-provider";
import { Toaster } from "@/components/ui/sonner";
import { directionOf } from "@/i18n/config";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NavigationProgress } from "@/components/navigation-progress";
import { PrintDialogProvider } from "@/components/print-dialog";
import { QueryProvider } from "@/components/query-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { DEFAULT_PALETTE, isPalette, PALETTE_COOKIE } from "@/lib/palettes";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common");
  return {
    title: { template: "%s · Cabinova", default: "Cabinova" },
    description: t("appDescription"),
    robots: { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const dir = directionOf(locale);
  const t = await getTranslations("common");
  // The colour theme chosen in this browser (Thème 1 without the attribute).
  const saved = (await cookies()).get(PALETTE_COOKIE)?.value;
  const palette = isPalette(saved) && saved !== DEFAULT_PALETTE ? saved : undefined;

  return (
    <html
      lang={locale}
      dir={dir}
      data-palette={palette}
      // next-themes sets the theme class before React hydrates.
      suppressHydrationWarning
      className={`${instrumentSans.variable} ${plexArabic.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <NextIntlClientProvider>
        <DirectionProvider dir={dir}>
        <ThemeProvider>
          {/* useSearchParams: rendered on the client only. */}
          <Suspense fallback={null}>
            <NavigationProgress />
          </Suspense>
          <NuqsAdapter>
            <QueryProvider>
              <TooltipProvider>
                <PrintDialogProvider>{children}</PrintDialogProvider>
              </TooltipProvider>
            </QueryProvider>
          </NuqsAdapter>
          {/* Above the chat button, bottom-end of the clinic pages. */}
          <Toaster dir={dir} containerAriaLabel={t("toasts")} offset={{ bottom: 88 }} mobileOffset={{ bottom: 84 }} />
        </ThemeProvider>
        </DirectionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
