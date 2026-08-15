import type { Metadata } from "next";
import type { ReactNode } from "react";
import { bodyFont, displayFont, monoFont } from "./fonts";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Flownt",
  description: "Çok şirketli muhasebe ve ticari işlemler programı",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" className={`${displayFont.variable} ${monoFont.variable} ${bodyFont.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
