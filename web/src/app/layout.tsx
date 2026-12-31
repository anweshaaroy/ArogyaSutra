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
          <footer className="print:hidden border-t border-sky-200 bg-[#d9effc]/60 py-5 text-sm text-slate-700">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-medium">
                <span className="font-bold text-[#1b3b6f]">ArogyaSutra</span>
                <span className="text-slate-400">&bull;</span>
                <span>Decentralized Healthcare &amp; Insurance on Ethereum &amp; IPFS</span>
              </div>
              <div className="text-slate-600">
                Built by{" "}
                <a
                  href="https://github.com/anweshaaroy/ArogyaSutra"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#1b3b6f] hover:underline"
                >
                  Anwesha
                </a>
              </div>
            </div>
          </footer>
        </Web3Provider>
      </body>
    </html>
  );
}
