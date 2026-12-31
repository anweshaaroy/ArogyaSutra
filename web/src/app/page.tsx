"use client";

import { Lock, ShieldCheck, Stethoscope, UserCheck, Volume2 } from "lucide-react";
import Link from "next/link";

export default function HomePage() {
  return (
    <div className="space-y-12 py-6">
      {/* Hero Card */}
      <div className="flex items-center justify-center">
        <div className="relative w-full max-w-4xl bg-sky-200/80 rounded-3xl p-8 md:p-12 shadow-xl border border-sky-300/70 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {/* Medical Folder & Stethoscope Illustration */}
          <div className="flex flex-col items-center justify-center space-y-6">
            <div className="w-56 h-56 bg-white/80 rounded-2xl border border-sky-300 shadow-inner flex items-center justify-center p-6">
              <svg
                viewBox="0 0 200 200"
                className="w-full h-full"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect
                  x="25"
                  y="45"
                  width="150"
                  height="115"
                  rx="14"
                  fill="#38bdf8"
                />
                <path
                  d="M25 55C25 46.7157 31.7157 40 40 40H82L96 55H25Z"
                  fill="#0284c7"
                />
                <rect x="88" y="75" width="24" height="58" rx="4" fill="#ffffff" />
                <rect x="71" y="92" width="58" height="24" rx="4" fill="#ffffff" />
                <path
                  d="M52 145C52 162 72 172 100 172C128 172 148 162 148 145"
                  stroke="#1e293b"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <circle cx="148" cy="142" r="9" fill="#1e293b" />
                <circle cx="148" cy="142" r="4" fill="#e2e8f0" />
              </svg>
            </div>
            <div className="flex gap-4">
              <Link
                href="/login"
                className="px-6 py-2.5 bg-[#1b3b6f] hover:bg-[#152e57] text-white font-semibold rounded-lg shadow transition text-sm"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="px-6 py-2.5 bg-white hover:bg-sky-50 text-[#1b3b6f] border border-[#1b3b6f]/30 font-semibold rounded-lg shadow-sm transition text-sm"
              >
                Register
              </Link>
            </div>
          </div>

          {/* Info Document Card */}
          <div className="bg-white rounded-2xl p-7 shadow-md border border-sky-100 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 bg-[#1b3b6f] rounded-lg flex items-center justify-center text-white font-black text-xl shrink-0">
                A
              </div>
              <div>
                <h1 className="text-3xl font-extrabold text-slate-800 leading-tight">
                  ArogyaSutra
                </h1>
                <p className="text-xs font-semibold text-[#1b3b6f] tracking-wide">
                  Decentralized Health Records &amp; Insurance
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-[15px] font-bold text-slate-800">Blockchain:</h2>
              <p className="text-[15px] text-slate-700 leading-relaxed">
                Blockchain-based application that uses a decentralized network of
                computers to record and verify transactions, making it virtually
                impossible to alter or hack data stored on the blockchain.
              </p>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-[15px] font-bold text-slate-800">
                Medical Insurance:
              </h2>
              <p className="text-[15px] text-slate-700 leading-relaxed">
                ArogyaSutra streamlines health insurance by providing a secure,
                transparent way to store, manage, and settle medical records and
                claims directly via smart contracts.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* How It Works */}
      <section className="max-w-4xl mx-auto space-y-5">
        <div className="text-center space-y-1.5">
          <h2 className="text-2xl font-bold text-slate-800">How It Works</h2>
          <p className="text-[15px] text-slate-600">
            Simple, secure healthcare &amp; insurance management in 3 steps
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-sky-200 rounded-2xl p-6 space-y-2.5 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 bg-[#1b3b6f] text-white rounded-lg flex items-center justify-center">
              <UserCheck size={20} />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              1. Register Your Role
            </h3>
            <p className="text-[15px] text-slate-700 leading-relaxed">
              Connect your wallet and register once as a Patient, Doctor, or
              Insurance Provider with zero centralized passwords.
            </p>
          </div>

          <div className="bg-white border border-sky-200 rounded-2xl p-6 space-y-2.5 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 bg-[#1b3b6f] text-white rounded-lg flex items-center justify-center">
              <Stethoscope size={20} />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              2. Share &amp; Diagnose
            </h3>
            <p className="text-[15px] text-slate-700 leading-relaxed">
              Patients choose which doctors can access their records. Doctors
              upload AES-256 encrypted prescriptions to IPFS.
            </p>
          </div>

          <div className="bg-white border border-sky-200 rounded-2xl p-6 space-y-2.5 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 bg-[#1b3b6f] text-white rounded-lg flex items-center justify-center">
              <ShieldCheck size={20} />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              3. Instant Insurance Claims
            </h3>
            <p className="text-[15px] text-slate-700 leading-relaxed">
              Active policies automatically trigger transparent claims that
              insurers can verify and settle on-chain in seconds.
            </p>
          </div>
        </div>
      </section>

      {/* Security & Accessibility Highlights */}
      <section className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3">
          <Lock size={20} className="text-[#1b3b6f] shrink-0" />
          <div>
            <p className="font-bold text-slate-800 text-[15px]">AES-256-GCM + IPFS</p>
            <p className="text-sm text-slate-600">
              Encrypted reports with SHA-256 integrity
            </p>
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3">
          <ShieldCheck size={20} className="text-[#1b3b6f] shrink-0" />
          <div>
            <p className="font-bold text-slate-800 text-[15px]">ECDSA Verified</p>
            <p className="text-sm text-slate-600">
              Every action signed on Ethereum
            </p>
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3">
          <Volume2 size={20} className="text-[#1b3b6f] shrink-0" />
          <div>
            <p className="font-bold text-slate-800 text-[15px]">Senior-Friendly</p>
            <p className="text-sm text-slate-600">
              Voice read-aloud, QR health card &amp; print
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
