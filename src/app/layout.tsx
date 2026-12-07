import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { MoneyProvider } from "@/providers/money-provider";
import { RoleProvider } from "@/providers/role-provider";
import { PwaRegister } from "./pwa-register";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export const metadata: Metadata = {
  title: "Amar Taka - Money Management",
  description:
    "Neo-brutalist personal finance experience for tracking income, expenses, wallets, and categories.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Amar Taka",
  },
  icons: {
    icon: "/icons/amartaka-192x192.png",
    apple: "/icons/amartaka-192x192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} antialiased`}
      >
        <PwaRegister />
        <RoleProvider>
          <MoneyProvider>{children}</MoneyProvider>
        </RoleProvider>
      </body>
    </html>
  );
}
