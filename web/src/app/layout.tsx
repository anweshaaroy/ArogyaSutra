import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Web3Provider } from "@/components/Web3Provider";

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ArogyaSutra - Blockchain Medical Records & Insurance",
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
        className={`${jakartaSans.variable} ${jetbrainsMono.variable} font-sans antialiased min-h-screen bg-white text-slate-800 flex flex-col`}
      >
        <Web3Provider>
          <Navbar />
          <main className="flex-grow max-w-6xl mx-auto px-4 sm:px-6 py-8 w-full">
            {children}
          </main>
          <footer className="print:hidden border-t border-slate-200 bg-slate-50 py-5 text-center text-sm text-slate-600">
            ArogyaSutra &bull; Decentralized Healthcare &amp; Insurance &bull;
            Built on Ethereum &amp; IPFS
          </footer>
        </Web3Provider>
      </body>
    </html>
  );
}
