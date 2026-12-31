"use client";

import { AlertTriangle, Stethoscope } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useAccount,
  useChainId,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import { ACTIVE_CHAIN } from "@/lib/contract";
import { useIsMounted } from "@/lib/useIsMounted";

export function Navbar() {
  const mounted = useIsMounted();
  const pathname = usePathname();
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const isDashboard = pathname.startsWith("/dashboard");
  const isWrongNetwork = mounted && isConnected && chainId !== ACTIVE_CHAIN.id;

  const handleLogout = () => {
    disconnect();
    router.push("/login");
  };

  return (
    <header className="print:hidden bg-[#1b3b6f] text-white shadow-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between">
        <Link
          href="/"
          className="flex items-center gap-2.5 hover:opacity-90 transition-opacity"
        >
          <div className="w-8 h-8 bg-white/15 rounded-lg flex items-center justify-center border border-white/20">
            <Stethoscope size={18} className="text-sky-200" />
          </div>
          <span className="text-lg font-bold tracking-tight">ArogyaSutra</span>
        </Link>

        <div className="flex items-center gap-3 text-sm font-medium">
          {isWrongNetwork && (
            <button
              type="button"
              disabled={isSwitching}
              onClick={() => switchChain({ chainId: ACTIVE_CHAIN.id })}
              className="flex items-center gap-1.5 bg-amber-400 text-slate-900 px-3 py-1 rounded-md text-xs font-bold hover:bg-amber-300 transition"
            >
              <AlertTriangle size={13} />
              {isSwitching ? "Switching..." : `Switch to ${ACTIVE_CHAIN.name}`}
            </button>
          )}

          {mounted && isDashboard && isConnected && address ? (
            <div className="flex items-center gap-3">
              {!isWrongNetwork && (
                <span className="hidden sm:inline-flex items-center gap-1.5 bg-white/15 border border-white/20 text-sky-100 px-2.5 py-1 rounded-md text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  {ACTIVE_CHAIN.name}
                </span>
              )}
              <span className="bg-white text-[#1b3b6f] px-3 py-1 rounded-md font-mono text-xs font-bold shadow-sm">
                {address.slice(0, 6)}...{address.slice(-4)}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="text-sky-100 hover:text-white font-semibold text-sm transition-colors"
              >
                Log Out
              </button>
            </div>
          ) : (
            <nav className="flex items-center gap-5">
              <Link
                href="/login"
                className={`hover:text-sky-200 transition-colors ${
                  pathname === "/login" ? "text-white font-bold underline" : "text-sky-100"
                }`}
              >
                Login
              </Link>
              <Link
                href="/register"
                className={`hover:text-sky-200 transition-colors ${
                  pathname === "/register" ? "text-white font-bold underline" : "text-sky-100"
                }`}
              >
                Register
              </Link>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
