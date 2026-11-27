import { ACADEMY } from "@/academy.config";
import type { Metadata, Viewport } from "next";
import { Geologica, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin", "cyrillic"], weight: ["400", "500", "600"] });
const geologica = Geologica({ variable: "--font-geologica", subsets: ["latin", "cyrillic"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: { default: ACADEMY.name, template: `%s · ${ACADEMY.name}` },
  description: `Видеокурсы ${ACADEMY.org} о работе в ${ACADEMY.productIn}: короткие ролики по вашей роли, тест и сертификат.`,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f4f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0f13" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={ACADEMY.lang} className={`${plex.variable} ${geologica.variable}`}>
      <body>{children}</body>
    </html>
  );
}
