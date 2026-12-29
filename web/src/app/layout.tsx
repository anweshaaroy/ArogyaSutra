import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Web3Provider } from "@/components/Web3Provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MediChain - Blockchain Medical Records & Insurance",
  description:
    "Secure decentralized medical record sharing and health insurance management on Ethereum & IPFS.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-white text-slate-800 flex flex-col`}
      >
        <Web3Provider>
          <Navbar />
          <main className="flex-grow max-w-6xl mx-auto px-4 sm:px-6 py-8 w-full">
            {children}
          </main>
        </Web3Provider>
      </body>
    </html>
  );
}
