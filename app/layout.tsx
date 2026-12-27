import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { FarmProvider } from "@/hooks";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgriSphere — Your Farm Companion",
  description:
    "A simple, visual-first agricultural companion for farmers in Telugu and English. Phase 1 local prototype.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700&family=Noto+Sans+Telugu:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link rel="preload" as="image" href="/images/hero-farm.jpg" />
      </head>
      <body className="font-sans antialiased">
        <FarmProvider>
          <AppShell>{children}</AppShell>
        </FarmProvider>
      </body>
    </html>
  );
}
