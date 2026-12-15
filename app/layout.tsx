import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { Attribution } from "@/components/site/Attribution";
import { CookieConsent } from "@/components/site/CookieConsent";
import { consentBootstrapScript } from "@/lib/consent";
import { ogImage } from "@/lib/metadata";
import { siteConfig } from "@/lib/siteConfig";

// Two families, held in one place (the type system is in globals.css):
//
//   Display  PP Monument Extended Bold: major headings, hero titles and
//            the text-only statement banners. Regular as well, for the
//            homepage headline on phones and tablets.
//   Text     Söhne: body copy, subtitles, navigation, buttons and the
//            smaller headings.
//
// Both are licensed typefaces and their files are not in this repository
// (it is public, and neither licence allows the files to be published in
// one). Until they are supplied the closest open-licensed stand-ins load
// from next/font: Archivo at its widest (125%) for the display face and
// Inter for the text face.
//
// To switch to the licensed faces, with the .woff2 files in app/fonts/
// (kept out of a public repository):
//
//   import localFont from "next/font/local";
//   const monument = localFont({
//     src: [
//       { path: "./fonts/PPMonumentExtended-Regular.woff2", weight: "400" },
//       { path: "./fonts/PPMonumentExtended-Bold.woff2", weight: "700" },
//     ],
//     variable: "--font-monument",
//     display: "swap",
//   });
//   const sohne = localFont({
//     src: [
//       { path: "./fonts/Sohne-Buch.woff2", weight: "400" },
//       { path: "./fonts/Sohne-Kraftig.woff2", weight: "500" },
//       { path: "./fonts/Sohne-Halbfett.woff2", weight: "600" },
//       { path: "./fonts/Sohne-Dreiviertelfett.woff2", weight: "700" },
//     ],
//     variable: "--font-sohne",
//     display: "swap",
//   });
//
// and add `monument.variable` and `sohne.variable` to the <html> className
// below. The stacks in globals.css prefer --font-monument and --font-sohne
// when they are defined, so nothing else changes family; then remeasure
// the display face (the "Display face metrics" block in globals.css and
// the tables in lib/titleFit.ts) so the fitted lines still fit.
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: "madebyobra | Bespoke merchandise design and manufacturing",
    template: "%s | madebyobra",
  },
  description: siteConfig.description,
  robots: { index: true, follow: true },
  // Fallback only: every route builds its complete `openGraph` block through
  // lib/metadata.ts, because a page-level `openGraph` replaces this object.
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    locale: "en_GB",
    images: [ogImage],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-GB"
      className={`${archivo.variable} ${inter.variable} h-full`}
    >
      <head>
        {/* First in <head>: Consent Mode defaults (everything denied) and
            any stored choice, before any tag can load. lib/consent.ts. */}
        <script
          dangerouslySetInnerHTML={{ __html: consentBootstrapScript() }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-paper text-navy">
        <a
          href="#main"
          className="btn btn-primary btn-skip fixed left-4 top-4 z-[80] -translate-y-[200%] focus:translate-y-0"
        >
          <span>Skip to content</span>
        </a>
        <Header />
        {/* Wrapped so the header can make the page inert while its menu is open. */}
        <div id="page" className="flex flex-1 flex-col">
          {/* Before the content, so keyboard users reach it first. */}
          <CookieConsent />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer />
        </div>
        <Attribution />
      </body>
    </html>
  );
}
