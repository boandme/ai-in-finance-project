import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cushion: how much to set aside for medical bills",
  description: "A machine-learning model trained on the Medical Expenditure Panel Survey estimates the range of yearly out-of-pocket health costs for people like you, and how big a savings cushion covers them.",
};
export const viewport: Viewport = { themeColor: "#1f5c99", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 bg-white px-3 py-2 rounded z-50">Skip to content</a>
        <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
          <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex shrink-0 items-center gap-2 text-xl font-bold tracking-tight" aria-label="Cushion home"><Logo /><span className="hidden sm:inline">Cushion</span></Link>
            <ul className="flex items-center gap-0.5 text-sm sm:gap-1 sm:text-[15px]">
              {[["/estimate", "Estimate", "Estimate"], ["/evaluation", "How well it works", "Results"], ["/about", "Method & data", "Method"]].map(([h, l, s]) => (
                <li key={h}><Link className="whitespace-nowrap rounded-md px-2 py-1.5 hover:bg-brand-soft sm:px-3" href={h}><span className="hidden sm:inline">{l}</span><span className="sm:hidden">{s}</span></Link></li>
              ))}
            </ul>
          </nav>
        </header>
        <main id="main" className="flex-1">{children}</main>
        <footer className="border-t border-line bg-white">
          <div className="mx-auto max-w-6xl space-y-1 px-4 py-6 text-sm text-muted">
            <p><strong className="text-ink">Educational estimate, not financial or medical advice.</strong> Cushion describes what people with similar answers spent in a national survey. It can&apos;t know your bills, plan or prices.</p>
            <p>Your answers are used only to compute the estimate and are not stored. Data: AHRQ Medical Expenditure Panel Survey, public use files.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
