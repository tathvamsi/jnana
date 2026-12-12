import type { Metadata } from "next";
import {
  Geist,
  Geist_Mono,
  Noto_Sans_Devanagari,
  Noto_Sans_Kannada,
} from "next/font/google";
import "./globals.css";
import { Providers } from "../components/providers";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
const kannada = Noto_Sans_Kannada({ subsets: ["kannada"], variable: "--font-kannada" });
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari" });

const themeScript = `
(() => {
  try {
    const saved = localStorage.getItem("jnana-theme");
    const choice = saved === "light" || saved === "system" ? saved : "dark";
    const system = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    document.documentElement.dataset.theme = choice === "system" ? system : choice;
  } catch {}
})();`;

export const metadata: Metadata = {
  title: "Jnana",
  description: "A free, open-source platform for learning to code.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" className={`${geist.variable} ${geistMono.variable} ${kannada.variable} ${devanagari.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
