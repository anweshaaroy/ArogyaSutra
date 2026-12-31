"use client";

import { AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAccount, useConnect, useReadContract } from "wagmi";
import { metaMask } from "wagmi/connectors";
import { CONTRACT_ADDRESS, AROGYA_SUTRA_ABI } from "@/lib/contract";
import { useIsMounted } from "@/lib/useIsMounted";

export default function LoginPage() {
  const mounted = useIsMounted();
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { connect, isPending: isConnecting } = useConnect();
  const [errorMsg, setErrorMsg] = useState("");

  const { data: user, isFetching } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "users",
    args: address ? [address] : undefined,
    query: {
      enabled: mounted && Boolean(address),
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConnected || !address) {
      setErrorMsg("Please connect your MetaMask wallet first.");
      return;
    }
    if (!user || !user[5]) {
      setErrorMsg("This wallet is not registered yet. Please register first.");
      return;
    }
    setErrorMsg("");
    router.push("/dashboard");
  };

  return (
    <div className="py-12">
      <div className="max-w-2xl mx-auto bg-[#d9effc] border border-sky-200 rounded-xl shadow-md p-8">
        <h2 className="text-2xl font-bold text-slate-800 mb-6">Login</h2>

        {errorMsg && (
          <div className="mb-5 bg-red-50 border border-red-300 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2 text-sm font-medium">
            <AlertCircle size={18} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Connect Wallet:
            </label>
            <button
              type="button"
              disabled={isConnecting}
              onClick={() => connect({ connector: metaMask() })}
              className="w-full bg-white hover:bg-sky-50 border border-slate-300 text-slate-700 py-2.5 px-4 rounded-md text-sm font-medium transition text-center"
            >
              {mounted && isConnected && address
                ? `Connected Wallet with Address: ${address}`
                : isConnecting
                  ? "Connecting..."
                  : "Connect to Metamask"}
            </button>
          </div>

          <button
            type="submit"
            disabled={!mounted || !isConnected || isFetching}
            className="bg-[#1b3b6f] hover:bg-[#152e57] disabled:bg-slate-400 text-white font-semibold px-6 py-2.5 rounded-md text-sm transition shadow-sm"
          >
            {mounted && isFetching ? "Checking..." : "Submit"}
          </button>
        </form>
      </div>
    </div>
  );
}
