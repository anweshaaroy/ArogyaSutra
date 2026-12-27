import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { WalletConnectButton } from "@/components/WalletConnectButton";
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
  title: "MediChain - Decentralized Medical Records",
  description: "A secure and decentralized medical record system",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-[#09090b] text-zinc-100 flex flex-col`}
      >
        <Web3Provider>
          <div className="flex flex-col min-h-screen">
            <header className="border-b border-zinc-800 bg-zinc-950/50 backdrop-blur-md sticky top-0 z-50">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                <div className="flex items-center gap-8">
                  <Link
                    href="/"
                    className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                  >
                    <div className="w-8 h-8 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center text-white font-black text-lg shadow-sm ring-1 ring-white/10">
                      M
                    </div>
                    <h1 className="text-xl font-bold tracking-tight text-zinc-100">
                      MediChain
                    </h1>
                  </Link>

                  <nav className="flex items-center gap-4 sm:gap-6 text-sm font-medium text-zinc-400">
                    <Link
                      href="/patient"
                      className="hover:text-cyan-400 transition-colors"
                    >
                      Patient
                    </Link>
                    <Link
                      href="/doctor"
                      className="hover:text-cyan-400 transition-colors"
                    >
                      Doctor
                    </Link>
                    <Link
                      href="/admin"
                      className="hover:text-cyan-400 transition-colors"
                    >
                      Admin
                    </Link>
                  </nav>
                </div>
                <WalletConnectButton />
              </div>
            </header>
            <main className="flex-grow max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
              {children}
            </main>
            <footer className="border-t border-zinc-800 py-6 text-center text-sm text-zinc-500">
              © 2026 MediChain System
            </footer>
          </div>
        </Web3Provider>
      </body>
    </html>
  );
}
