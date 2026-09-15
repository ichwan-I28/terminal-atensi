import type { Metadata } from "next";
import { JetBrains_Mono, Archivo } from "next/font/google";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import "./globals.css";

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--at-font-mono",
  display: "swap",
});

// Only for the inlined logotype SVG (components/Logotype.tsx) — it carries
// live font-family="Archivo" text. An SVG referenced via <img src> can't
// see this at all, which is why the logotype is inlined directly into the
// page rather than <img>-referenced. Same reasoning as atensi.markets'
// root layout.
const archivo = Archivo({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--at-font-archivo",
  display: "swap",
});

const ASSETS = "/atensi-markets-assets";

export const metadata: Metadata = {
  title: "atensi terminal",
  description: "Desktop watchlist terminal for atensi.markets — watches markets, holds nothing.",
  icons: {
    icon: [
      { url: `${ASSETS}/favicon/favicon-32.png`, sizes: "32x32", type: "image/png" },
      { url: `${ASSETS}/favicon/favicon-16.png`, sizes: "16x16", type: "image/png" },
      { url: `${ASSETS}/favicon/favicon-256.png`, sizes: "256x256", type: "image/png" },
    ],
    apple: [{ url: `${ASSETS}/app-icon/app-icon-1024.png`, sizes: "1024x1024", type: "image/png" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${mono.variable} ${archivo.variable}`}>
      <body>
        <div className="at-construction-banner">
          Semua yang ada di sini masih ilustrasi/rancangan — bukan produk asli, situs masih under construction.
        </div>
        {children}
      </body>
    </html>
  );
}
