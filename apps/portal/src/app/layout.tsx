import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "UCSPyaySpace — Student Subdomains & Portfolio Showcase",
  description:
    "Custom subdomains and developer portfolio showcase for University of Computer Studies, Pyay students. Fast, VPN-free access across Myanmar.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} min-h-screen bg-[#09090b] font-sans text-zinc-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-200`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
