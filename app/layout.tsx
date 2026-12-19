import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Manrope, Noto_Sans_Devanagari, Noto_Sans_Kannada } from "next/font/google";
import "./globals.css";
import { Providers } from "../components/providers";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], variable: "--font-ibm-plex-sans", display: "swap" });
const plexMono = IBM_Plex_Mono({ weight: ["400", "500", "600", "700"], subsets: ["latin"], variable: "--font-ibm-plex-mono", display: "swap" });
const kannada = Noto_Sans_Kannada({ subsets: ["kannada"], variable: "--font-kannada" });
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari" });

const themeScript = `
(() => {
  try {
    const saved = localStorage.getItem("codescrim-theme") ?? localStorage.getItem("jnana-theme");
    const choice = saved === "light" || saved === "system" ? saved : "dark";
    const system = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    document.documentElement.dataset.theme = choice === "system" ? system : choice;
  } catch {}
})();`;

export const metadata: Metadata = {
  title: "CodeScrim",
  description: "A free, open-source platform for learning to code.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" className={`${manrope.variable} ${plexSans.variable} ${plexMono.variable} ${kannada.variable} ${devanagari.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
