import type { Metadata } from "next";
import { Instrument_Serif, Literata, Outfit } from "next/font/google";
import { Providers } from "@/components/Providers";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Breakfast Club",
    template: "%s · Breakfast Club",
  },
  description:
    "Chapter-by-chapter book discussions — read on your own, talk in the margins together.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${literata.variable} ${outfit.variable} h-full`}
    >
      <body className="min-h-full flex flex-col antialiased game-body">
        <Providers>
          <div className="game-stage">
            <div className="game-panel">
              <SiteHeader />
              <main>{children}</main>
              <footer className="site-footer">
                <p>
                  Breakfast Club — bring your book, pull up a chair, leave a
                  note.
                </p>
              </footer>
            </div>
          </div>
        </Providers>
      </body>
    </html>
  );
}
