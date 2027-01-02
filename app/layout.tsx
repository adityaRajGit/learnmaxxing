import type { Metadata } from "next";
import { Bricolage_Grotesque, Lexend } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], weight: "800" });
const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Learnmaxxing",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${lexend.variable}`}>
      <body>
        {children}
        <footer className="p-3 text-center text-sm">
          <Link href="/privacy" className="link inline-flex min-h-11 items-center px-3">Privacy</Link>
        </footer>
      </body>
    </html>
  );
}
