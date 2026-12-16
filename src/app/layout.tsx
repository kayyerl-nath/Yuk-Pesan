import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kopi & Dapur Senja — Sistem Kasir & Pemesanan Meja Digital",
  description:
    "Platform pemesanan meja digital, terminal kasir POS, dan analitik penjualan harian restoran.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="min-h-screen antialiased selection:bg-orange-200 selection:text-orange-950">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
