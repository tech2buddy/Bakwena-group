import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const sans = Geist({ variable: "--font-sans-geist", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-mono-geist", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "GEYFSP 2027 · Gauteng Emerging Young Farmers Support Programme",
    template: "%s · GEYFSP 2027",
  },
  description:
    "Apply for the Gauteng Emerging Young Farmers Support Programme: layer chicks, training and mentorship for young poultry farmers in Gauteng. Applications close 15 January 2027.",
  icons: { icon: "/brand/geyfsp-icon.svg" },
};

export const viewport: Viewport = { themeColor: "#060b08", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-ZA" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
