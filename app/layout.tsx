import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import "@fontsource-variable/sofia-sans";
import "@fontsource-variable/sofia-sans-extra-condensed";
import "./globals.css";
import { Intro } from "@/components/intro";
import { Nav, NavBar } from "@/components/nav";
import { THEME_SCRIPT } from "@/lib/theme-script";
import { usingSampleData } from "@/lib/data";

export const metadata: Metadata = {
  title: { default: "UBfut: University of Benin football", template: "%s | UBfut" },
  description: "Fixtures, live scores, tables, teams and registered players for football at the University of Benin.",
  openGraph: { siteName: "UBfut", type: "website", locale: "en_NG" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme and intro scripts set attributes on <html> before React loads.
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <Intro />
        <a className="skip" href="#main">Skip to content</a>
        <Suspense><SampleNotice /></Suspense>
        <header className="top">
          <div className="wrap top-row">
            <Link href="/" prefetch={false} className="brand">UBfut <span>University of Benin</span></Link>
            <Suspense fallback={<NavBar path={null} />}><Nav /></Suspense>
            <Link href="/search" className="round" aria-label="Search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20" /></svg></Link>
          </div>
        </header>
        <main id="main" className="wrap">
          <Suspense fallback={<Loading />}>{children}</Suspense>
        </main>
      </body>
    </html>
  );
}

function Loading() {
  return (
    <div role="status">
      <span className="sr">Loading</span>
      <div className="ghost ghost-l" />
      <div className="ghost" />
      <div className="ghost" />
    </div>
  );
}

async function SampleNotice() {
  // Checked per request, so connecting a database takes effect without a rebuild.
  await connection();
  return usingSampleData() ? <p className="notice">Sample season. These players and results are made up.</p> : null;
}
