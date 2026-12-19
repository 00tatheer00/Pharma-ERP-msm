import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { RegisterServiceWorker } from "@/components/pwa";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "Smart Pharmacy Management System";
const description =
  "Pharmacy stock, point of sale, expiry alerts, reports and AI shelf scanning in one place.";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://pharma-erp-msm.vercel.app",
  ),
  title,
  description,
  applicationName: "Smart Pharmacy",
  openGraph: {
    title,
    description,
    siteName: "Smart Pharmacy",
    type: "website",
    locale: "en_PK",
    url: "/",
  },
  twitter: { card: "summary_large_image", title, description },
  appleWebApp: { capable: true, title: "Smart Pharmacy", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
