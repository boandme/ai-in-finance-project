import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Nav } from "@/components/Nav";
import "@fontsource-variable/public-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./globals.css";

const TITLE = "Cushion: how much to set aside for medical bills";
const DESCRIPTION = "A machine-learning model trained on the Medical Expenditure Panel Survey estimates the range of yearly out-of-pocket health costs for people like you, and how big a savings cushion covers them.";
// absolute links for link previews (chat apps and email show the title, the description and a picture of the landing page)
export const metadata: Metadata = {
  metadataBase: new URL("https://boandme.github.io/cushion/"),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", url: "./", images: [{ url: "og.png", width: 1200, height: 630, alt: "The Cushion home page" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["og.png"] },
};
export const viewport: Viewport = { themeColor: "#18241f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="sr-only z-50 bg-sheet px-3 py-2 focus:not-sr-only focus:absolute focus:left-2 focus:top-2">Skip to content</a>
        <header className="border-b-2 border-ink bg-sheet">
          <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 px-4 py-2">
            <Link href="/" className="flex shrink-0 items-center gap-2 py-2 text-xl font-bold" aria-label="Cushion home"><Logo /><span>Cushion</span></Link>
            <Nav />
          </nav>
        </header>
        <main id="main" className="flex-1">{children}</main>
        <footer className="border-t border-rule bg-sheet">
          <div className="mx-auto max-w-6xl space-y-1 px-4 py-6 text-[15px] text-muted">
            <p><strong className="text-ink">Educational estimate, not financial or medical advice.</strong> Cushion describes what people with similar answers spent in a national survey. It can&apos;t know your bills, plan or prices.</p>
            <p>Your answers are used only to compute the estimate and are not stored. Data: AHRQ Medical Expenditure Panel Survey, public use files.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
