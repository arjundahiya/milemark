import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { ServiceWorkerRegistrar } from "@/components/providers/service-worker-registrar";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://milemark-omega.vercel.app"
  ),
  title: {
    default: "Milemark",
    template: "%s · Milemark",
  },
  description:
    "Private fitness tracking for runs, rides, walks and swims. Everything stays on your device.",
  applicationName: "Milemark",
  openGraph: {
    title: "Milemark",
    description:
      "Private fitness tracking for runs, rides, walks and swims. Everything stays on your device.",
    siteName: "Milemark",
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Milemark — private fitness tracking",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Milemark",
    description:
      "Private fitness tracking for runs, rides, walks and swims. Everything stays on your device.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Milemark — private fitness tracking",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0d10",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-svh">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <ServiceWorkerRegistrar />
        </ThemeProvider>
      </body>
    </html>
  );
}