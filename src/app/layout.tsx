import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PAUD Gembira RW 06 — Perkembangan Anak & Rapor Naratif",
  description:
    "Aplikasi PWA Guru PAUD Gembira RW 06 untuk mencatat observasi, catatan anekdot, hasil karya, dan rapor naratif otomatis.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "PAUD Gembira",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#4E61F6",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${figtree.variable} h-full antialiased print:h-auto print:block`}
    >
      <body className="min-h-dvh bg-[#F7F8FA] text-[#0E0E0E] font-sans flex flex-col print:block print:min-h-0 print:h-auto print:bg-white print:m-0 print:p-0">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
