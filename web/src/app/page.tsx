"use client";

import { Activity, FileLock2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAccount, useReadContract } from "wagmi";
import { CONTRACT_ADDRESS, MEDI_CHAIN_ABI } from "@/lib/contract";

export default function HomePage() {
  const { isConnected, address } = useAccount();
  const router = useRouter();

  const { data: adminAddress } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "admin",
  });

  const { data: isDoctor } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "verifiedDoctors",
    args: address ? [address] : undefined,
    query: {
      enabled: Boolean(address),
    },
  });

  const { data: recordsCount } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getRecordsCount",
  });

  const { data: accessLogsCount } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getAccessLogsCount",
  });

  useEffect(() => {
    if (isConnected && address) {
      if (
        typeof adminAddress === "string" &&
        address.toLowerCase() === adminAddress.toLowerCase()
      ) {
        router.push("/admin");
      } else if (isDoctor) {
        router.push("/doctor");
      } else {
        router.push("/patient");
      }
    }
  }, [isConnected, address, adminAddress, isDoctor, router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-10 max-w-3xl mx-auto">
      <div className="w-20 h-20 bg-zinc-900 border border-zinc-800 rounded-2xl flex items-center justify-center shadow-lg shadow-black/50">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-cyan-400"
        >
          <path d="M11 2a2 2 0 0 0-2 2v5H4a2 2 0 0 0-2 2v2c0 1.1.9 2 2 2h5v5c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2v-5h5a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-5V4a2 2 0 0 0-2-2h-2z" />
        </svg>
      </div>

      <div className="space-y-4">
        <h2 className="text-4xl md:text-5xl font-extrabold text-zinc-100 tracking-tight">
          Secure. Decentralized. <span className="text-cyan-400">Yours.</span>
        </h2>
        <p className="text-xl text-zinc-400 max-w-2xl mx-auto font-light">
          MediChain gives you full control over your medical records. Your data
          is encrypted by your wallet and stored on IPFS.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
        <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-xl flex items-center gap-3 text-left">
          <div className="p-2.5 bg-cyan-950/60 border border-cyan-800/50 rounded-lg text-cyan-400">
            <FileLock2 size={18} />
          </div>
          <div>
            <p className="text-xs text-zinc-500 font-semibold uppercase tracking-wider">
              Encrypted Records
            </p>
            <p className="text-lg font-bold text-zinc-100">
              {recordsCount !== undefined ? recordsCount.toString() : "—"}
            </p>
          </div>
        </div>
        <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-xl flex items-center gap-3 text-left">
          <div className="p-2.5 bg-emerald-950/60 border border-emerald-800/50 rounded-lg text-emerald-400">
            <Activity size={18} />
          </div>
          <div>
            <p className="text-xs text-zinc-500 font-semibold uppercase tracking-wider">
              Audited Accesses
            </p>
            <p className="text-lg font-bold text-zinc-100">
              {accessLogsCount !== undefined ? accessLogsCount.toString() : "—"}
            </p>
          </div>
        </div>
        <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-xl flex items-center gap-3 text-left">
          <div className="p-2.5 bg-amber-950/60 border border-amber-800/50 rounded-lg text-amber-400">
            <ShieldCheck size={18} />
          </div>
          <div>
            <p className="text-xs text-zinc-500 font-semibold uppercase tracking-wider">
              Security Standard
            </p>
            <p className="text-sm font-bold text-zinc-100">
              AES-256 + SHA-256
            </p>
          </div>
        </div>
      </div>

      {!isConnected ? (
        <div className="p-8 bg-zinc-900/50 border border-zinc-800 rounded-2xl shadow-xl w-full backdrop-blur-sm">
          <p className="text-zinc-400 mb-6 font-medium text-lg">
            Please connect your wallet to continue
          </p>
          <div className="animate-bounce">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mx-auto text-cyan-400"
            >
              <path d="m7 7 5 5 5-5" />
              <path d="m7 13 5 5 5-5" />
            </svg>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5 items-center w-full max-w-sm">
          <div className="w-full px-6 py-5 bg-zinc-900/50 border border-zinc-800 rounded-xl shadow-lg">
            <p className="text-sm text-zinc-500 uppercase tracking-wider mb-1">
              Connected as
            </p>
            <p className="font-mono font-medium text-zinc-200 text-lg">
              {address?.slice(0, 8)}...{address?.slice(-6)}
            </p>
          </div>
          <button
            type="button"
            disabled
            className="w-full px-6 py-3 bg-zinc-800 text-zinc-400 border border-zinc-700/50 rounded-lg animate-pulse font-medium"
          >
            Redirecting to your portal...
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full pt-10 border-t border-zinc-800/50">
        {[
          {
            href: "/patient",
            title: "Patient",
            desc: "Manage your records & permissions",
          },
          {
            href: "/doctor",
            title: "Doctor",
            desc: "Access records shared with you",
          },
          {
            href: "/admin",
            title: "Admin",
            desc: "Whitelist official doctor wallets",
          },
        ].map((role) => (
          <Link
            key={role.title}
            href={role.href}
            className="p-6 bg-zinc-900/30 border border-zinc-800/80 hover:bg-zinc-900/80 hover:border-cyan-500/40 transition-all rounded-2xl text-left"
          >
            <h3 className="font-bold text-zinc-200 mb-2">{role.title}</h3>
            <p className="text-sm text-zinc-500 leading-relaxed">{role.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
