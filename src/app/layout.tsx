import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { site } from "@/content/site";
import "./globals.css";

const anek = localFont({
  src: "../fonts/anek-latin.woff2",
  weight: "300 700",
  variable: "--font-anek",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});
/** Holds only the letters of the Tamil mark. If the name changes, fetch a new subset. */
const mark = localFont({ src: "../fonts/anek-tamil-mark.woff2", weight: "500", variable: "--font-mark" });

export const metadata: Metadata = { title: site.title, description: site.description };
export const viewport: Viewport = { themeColor: "#06303a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${anek.variable} ${mark.variable}`}>
      <body>{children}</body>
    </html>
  );
}
