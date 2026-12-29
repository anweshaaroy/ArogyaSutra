"use client";

import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex items-center justify-center min-h-[75vh]">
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
              {/* Blue medical folder */}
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
              {/* White medical cross */}
              <rect x="88" y="75" width="24" height="58" rx="4" fill="#ffffff" />
              <rect x="71" y="92" width="58" height="24" rx="4" fill="#ffffff" />
              {/* Stethoscope accent */}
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

        {/* Info Document Card matching video */}
        <div className="bg-white rounded-2xl p-7 shadow-md border border-sky-100 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#1b3b6f] rounded-lg flex items-center justify-center text-white font-black text-xl">
              M
            </div>
            <h1 className="text-3xl font-extrabold text-slate-800">
              MediChain
            </h1>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-sm font-bold text-slate-800">Blockchain:</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Blockchain based application that uses a decentralized network of
              computers to record and verify transactions, making it virtually
              impossible to alter or hack data stored on the blockchain.
            </p>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-sm font-bold text-slate-800">
              Medical Insurance:
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              MediChain has the potential to revolutionize the medical insurance
              industry by providing a secure and efficient way to store, manage
              and exchange medical insurance data.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
