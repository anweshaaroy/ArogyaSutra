"use client";

import { AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  useAccount,
  useConnect,
  usePublicClient,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { metaMask } from "wagmi/connectors";
import {
  ACTIVE_CHAIN,
  CONTRACT_ADDRESS,
  AROGYA_SUTRA_ABI,
  formatWeb3Error,
} from "@/lib/contract";
import { useIsMounted } from "@/lib/useIsMounted";

export default function RegisterPage() {
  const mounted = useIsMounted();
  const router = useRouter();
  const { address, isConnected, chainId } = useAccount();
  const { connect, isPending: isConnecting } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const publicClient = usePublicClient();

  const [designation, setDesignation] = useState<"1" | "2" | "3">("1");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [age, setAge] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const {
    writeContractAsync,
    data: txHash,
    isPending: isSigning,
    error: writeError,
  } = useWriteContract();
  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    error: receiptError,
  } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    if (isConfirmed) {
      const timer = setTimeout(() => router.push("/login"), 1200);
      return () => clearTimeout(timer);
    }
  }, [isConfirmed, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConnected || !address) {
      setErrorMsg("Please connect your MetaMask wallet first.");
      return;
    }
    setErrorMsg("");
    try {
      if (chainId !== ACTIVE_CHAIN.id) {
        await switchChainAsync({ chainId: ACTIVE_CHAIN.id });
      }
      const nonce =
        ACTIVE_CHAIN.id === 31337 && publicClient
          ? await publicClient.getTransactionCount({ address })
          : undefined;
      await writeContractAsync({
        abi: AROGYA_SUTRA_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "register",
        args: [
          Number(designation),
          name.trim(),
          email.trim(),
          designation === "1" ? BigInt(age || "0") : 0n,
        ],
        ...(nonce !== undefined ? { nonce } : {}),
      });
    } catch (err: unknown) {
      setErrorMsg(formatWeb3Error(err, "Registration failed."));
    }
  };

  const displayError =
    errorMsg ||
    (writeError ? formatWeb3Error(writeError) : "") ||
    (receiptError ? formatWeb3Error(receiptError) : "");

  return (
    <div className="py-10">
      <div className="max-w-2xl mx-auto bg-[#d9effc] border border-sky-200 rounded-xl shadow-md p-8">
        <h2 className="text-2xl font-bold text-slate-800 mb-6">Register</h2>

        {isConfirmed && (
          <div className="mb-5 bg-emerald-50 border border-emerald-300 text-emerald-800 px-4 py-3 rounded-lg flex items-center gap-2 text-sm font-medium">
            <CheckCircle size={18} />
            Registration confirmed! Redirecting to Login...
          </div>
        )}

        {displayError && (
          <div className="mb-5 bg-red-50 border border-red-300 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2 text-sm font-medium">
            <AlertCircle size={18} className="shrink-0" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Designation
            </label>
            <select
              value={designation}
              onChange={(e) =>
                setDesignation(e.target.value as "1" | "2" | "3")
              }
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-[#1b3b6f]"
            >
              <option value="1">Patient</option>
              <option value="2">Doctor</option>
              <option value="3">Insurance Provider</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Name
            </label>
            <input
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-[#1b3b6f]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Email
            </label>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-[#1b3b6f]"
            />
          </div>

          {designation === "1" && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Age
              </label>
              <input
                type="number"
                min="1"
                max="120"
                placeholder="Enter your age"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                required
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-[#1b3b6f]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={!mounted || !isConnected || isSigning || isConfirming}
            className="inline-flex items-center gap-2 bg-[#1b3b6f] hover:bg-[#152e57] disabled:bg-slate-400 text-white font-semibold px-6 py-2.5 rounded-md text-sm transition shadow-sm"
          >
            {(isSigning || isConfirming) && (
              <Loader2 size={15} className="animate-spin" />
            )}
            {isSigning
              ? "Confirm in Wallet..."
              : isConfirming
                ? "Registering..."
                : "Submit"}
          </button>
        </form>
      </div>
    </div>
  );
}
