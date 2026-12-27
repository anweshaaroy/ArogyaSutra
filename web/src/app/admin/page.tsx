"use client";

import {
  AlertCircle,
  CheckCircle,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Stethoscope,
  UserPlus,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { isAddress, parseAbiItem } from "viem";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import {
  CONTRACT_ADDRESS,
  MEDI_CHAIN_ABI,
  formatWeb3Error,
} from "@/lib/contract";

const DOCTOR_VERIFIED_EVENT = parseAbiItem(
  "event DoctorVerified(address indexed doctor, string name, string specialty)",
);

interface VerifiedDoctorEntry {
  address: `0x${string}`;
  name: string;
  specialty: string;
}

export default function AdminPage() {
  const [mounted, setMounted] = useState(false);
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();

  const [doctorAddr, setDoctorAddr] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [doctorSpecialty, setDoctorSpecialty] = useState("");
  const [searchAddr, setSearchAddr] = useState("");
  const [status, setStatus] = useState<
    "idle" | "signing" | "confirming" | "success" | "error"
  >("idle");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [directory, setDirectory] = useState<VerifiedDoctorEntry[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const {
    writeContractAsync,
    data: txHash,
    reset: resetWrite,
  } = useWriteContract();
  const {
    isLoading: isTxPending,
    isSuccess: isConfirmed,
    error: receiptError,
  } = useWaitForTransactionReceipt({ hash: txHash });

  const { data: contractAdmin } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "admin",
  });

  const isValidSearchAddr = isAddress(searchAddr);
  const {
    data: doctorProfile,
    isFetching: isCheckingStatus,
    refetch,
  } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "doctorProfiles",
    args: isValidSearchAddr ? [searchAddr] : undefined,
    query: {
      enabled: isValidSearchAddr,
    },
  });

  const loadDirectory = useCallback(async () => {
    if (!publicClient || !CONTRACT_ADDRESS) return;
    setLoadingDirectory(true);
    try {
      const logs = await publicClient.getLogs({
        address: CONTRACT_ADDRESS,
        event: DOCTOR_VERIFIED_EVENT,
        fromBlock: 0n,
        toBlock: "latest",
      });

      const uniqueAddrs = Array.from(
        new Set(
          logs
            .map((l) => l.args.doctor)
            .filter((d): d is `0x${string}` => Boolean(d)),
        ),
      );

      const profiles = await Promise.all(
        uniqueAddrs.map(async (docAddr) => {
          const prof = await publicClient.readContract({
            abi: MEDI_CHAIN_ABI,
            address: CONTRACT_ADDRESS,
            functionName: "doctorProfiles",
            args: [docAddr],
          });
          return {
            address: docAddr,
            name: prof[0] || "Verified Doctor",
            specialty: prof[1] || "General",
            isVerified: prof[2],
          };
        }),
      );

      setDirectory(
        profiles
          .filter((p) => p.isVerified)
          .map(({ address: docAddr, name, specialty }) => ({
            address: docAddr,
            name,
            specialty,
          })),
      );
    } catch (err) {
      console.error("Failed to load doctor directory:", err);
    } finally {
      setLoadingDirectory(false);
    }
  }, [publicClient]);

  useEffect(() => {
    if (mounted) {
      void loadDirectory();
    }
  }, [mounted, loadDirectory]);

  const isAdminWallet =
    Boolean(address) &&
    typeof contractAdmin === "string" &&
    address!.toLowerCase() === contractAdmin.toLowerCase();

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = doctorAddr.trim();
    if (!isAddress(trimmed)) {
      setStatus("error");
      setFeedbackMessage(
        "Please enter a valid Ethereum wallet address (0x...).",
      );
      return;
    }

    setStatus("signing");
    setFeedbackMessage("");
    resetWrite();
    try {
      await writeContractAsync({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "verifyDoctor",
        args: [
          trimmed,
          doctorName.trim() || "Verified Doctor",
          doctorSpecialty.trim() || "General Medicine",
        ],
      });
      setSearchAddr(trimmed);
      setDoctorAddr("");
      setDoctorName("");
      setDoctorSpecialty("");
    } catch (err: unknown) {
      setStatus("error");
      setFeedbackMessage(
        formatWeb3Error(err, "Failed to sign transaction."),
      );
    }
  };

  const handleRevoke = async (targetAddr: string) => {
    if (!isAddress(targetAddr)) return;
    setStatus("signing");
    setFeedbackMessage("");
    resetWrite();
    try {
      await writeContractAsync({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "revokeDoctor",
        args: [targetAddr],
      });
    } catch (err: unknown) {
      setStatus("error");
      setFeedbackMessage(
        formatWeb3Error(err, "Failed to sign transaction."),
      );
    }
  };

  useEffect(() => {
    if (txHash && !isConfirmed && !receiptError) {
      setStatus("confirming");
    }
    if (isConfirmed) {
      setStatus("success");
      setFeedbackMessage("Doctor verification status updated on-chain.");
      void refetch();
      void loadDirectory();
      const timer = setTimeout(() => {
        setStatus("idle");
        setFeedbackMessage("");
      }, 4000);
      return () => clearTimeout(timer);
    }
    if (receiptError) {
      setStatus("error");
      setFeedbackMessage(
        formatWeb3Error(receiptError, "Transaction failed on-chain."),
      );
    }
  }, [txHash, isConfirmed, receiptError, refetch, loadDirectory]);

  const profName = doctorProfile?.[0];
  const profSpecialty = doctorProfile?.[1];
  const isDoctor = Boolean(doctorProfile?.[2]);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-md">
          <h2 className="text-3xl font-bold text-zinc-100 mb-2">
            Admin Portal
          </h2>
          <p className="text-zinc-400 font-medium">
            Verify official doctor wallets and manage their clinical profiles
          </p>
        </div>
      </div>

      {mounted && (!isConnected || (contractAdmin && !isAdminWallet)) && (
        <div className="bg-amber-950/30 border border-amber-800/50 rounded-xl p-4 flex items-start gap-3 text-amber-300">
          <ShieldAlert size={20} className="shrink-0 mt-0.5 text-amber-400" />
          <div className="text-sm space-y-1">
            <p className="font-semibold">
              {!isConnected
                ? "Wallet not connected"
                : "Connected wallet is not the contract Admin"}
            </p>
            <p className="text-amber-300/80">
              Only the deployer wallet{" "}
              {typeof contractAdmin === "string" && (
                <span className="font-mono text-xs bg-amber-900/40 px-1.5 py-0.5 rounded">
                  {contractAdmin}
                </span>
              )}{" "}
              can verify or revoke doctors.
            </p>
          </div>
        </div>
      )}

      {status === "success" && feedbackMessage && (
        <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl p-4 flex items-center gap-3 text-emerald-400">
          <CheckCircle size={20} className="shrink-0" />
          <span className="text-sm font-medium">{feedbackMessage}</span>
        </div>
      )}

      {status === "error" && feedbackMessage && (
        <div className="bg-red-950/40 border border-red-800/60 rounded-xl p-4 flex items-center gap-3 text-red-400">
          <AlertCircle size={20} className="shrink-0" />
          <span className="text-sm font-medium">{feedbackMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-zinc-900/50 rounded-2xl shadow-sm border border-zinc-800 p-8 backdrop-blur-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-cyan-900/30 rounded-lg flex items-center justify-center text-cyan-400 border border-cyan-900/50">
              <UserPlus size={24} />
            </div>
            <h3 className="text-xl font-bold text-zinc-100">Add New Doctor</h3>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">
                Doctor Wallet Address
              </label>
              <input
                type="text"
                placeholder="0x..."
                className="w-full bg-zinc-950/50 border border-zinc-800 text-zinc-100 p-3.5 rounded-xl font-mono text-sm focus:ring-2 focus:ring-cyan-500 outline-none placeholder:text-zinc-600 transition-all"
                value={doctorAddr}
                onChange={(e) => setDoctorAddr(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">
                  Doctor Name
                </label>
                <input
                  type="text"
                  placeholder="Dr. A. Sen"
                  className="w-full bg-zinc-950/50 border border-zinc-800 text-zinc-100 p-3.5 rounded-xl text-sm focus:ring-2 focus:ring-cyan-500 outline-none placeholder:text-zinc-600 transition-all"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">
                  Department
                </label>
                <input
                  type="text"
                  placeholder="Cardiology"
                  className="w-full bg-zinc-950/50 border border-zinc-800 text-zinc-100 p-3.5 rounded-xl text-sm focus:ring-2 focus:ring-cyan-500 outline-none placeholder:text-zinc-600 transition-all"
                  value={doctorSpecialty}
                  onChange={(e) => setDoctorSpecialty(e.target.value)}
                  required
                />
              </div>
            </div>

            {(status === "signing" || isTxPending) && (
              <div className="bg-cyan-900/20 border border-cyan-800/50 rounded-lg p-3 flex items-center gap-3 text-cyan-400">
                <Loader2 className="animate-spin shrink-0" size={18} />
                <span className="text-sm font-medium">
                  {status === "signing"
                    ? "Confirm transaction in MetaMask..."
                    : "Confirming transaction on-chain..."}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={!doctorAddr.trim() || status === "signing" || isTxPending}
              className="w-full bg-cyan-600 text-white py-4 rounded-xl font-bold hover:bg-cyan-500 disabled:bg-zinc-800 disabled:text-zinc-500 transition shadow-sm"
            >
              Verify Doctor
            </button>
          </form>
        </div>

        <div className="bg-zinc-900/50 rounded-2xl shadow-sm border border-zinc-800 p-8 backdrop-blur-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-amber-900/30 rounded-lg flex items-center justify-center text-amber-500 border border-amber-900/50">
              <ShieldCheck size={24} />
            </div>
            <h3 className="text-xl font-bold text-zinc-100">Check Status</h3>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">
                Wallet Address
              </label>
              <input
                type="text"
                placeholder="Enter address to check..."
                className="w-full bg-zinc-950/50 border border-zinc-800 text-zinc-100 p-4 rounded-xl font-mono text-sm focus:ring-2 focus:ring-amber-500 outline-none placeholder:text-zinc-600 transition-all"
                value={searchAddr}
                onChange={(e) => setSearchAddr(e.target.value.trim())}
              />
            </div>

            {searchAddr && !isValidSearchAddr && (
              <p className="text-xs text-zinc-500">
                Enter a complete 42-character Ethereum address to check status.
              </p>
            )}

            {isValidSearchAddr && (
              <div
                className={`p-4 rounded-xl flex items-center justify-between gap-3 ${
                  isDoctor
                    ? "bg-emerald-900/20 border border-emerald-900/50"
                    : "bg-zinc-900/80 border border-zinc-800"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {isCheckingStatus ? (
                    <Loader2
                      size={20}
                      className="animate-spin text-zinc-400 shrink-0"
                    />
                  ) : isDoctor ? (
                    <CheckCircle
                      size={20}
                      className="text-emerald-500 shrink-0"
                    />
                  ) : (
                    <ShieldX size={20} className="text-zinc-500 shrink-0" />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <p
                      className={`font-bold text-sm ${
                        isDoctor ? "text-emerald-400" : "text-zinc-400"
                      }`}
                    >
                      {isCheckingStatus
                        ? "Checking..."
                        : isDoctor
                          ? profName || "Verified Doctor"
                          : "Not Verified"}
                    </p>
                    {isDoctor && profSpecialty && (
                      <p className="text-xs text-emerald-300/80 flex items-center gap-1">
                        <Stethoscope size={12} />
                        {profSpecialty}
                      </p>
                    )}
                    <p className="text-[10px] text-zinc-500 font-mono truncate">
                      {searchAddr}
                    </p>
                  </div>
                </div>
                {isDoctor && (
                  <button
                    type="button"
                    disabled={status === "signing" || isTxPending}
                    onClick={() => handleRevoke(searchAddr)}
                    className="text-xs font-bold text-red-500 hover:text-red-400 hover:underline disabled:opacity-50 transition-colors shrink-0"
                  >
                    Revoke Access
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-zinc-900/50 rounded-2xl border border-zinc-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users size={20} className="text-cyan-400" />
            <h3 className="text-lg font-bold text-zinc-100">
              Verified Doctors Directory
            </h3>
          </div>
          <span className="text-xs text-zinc-500 font-medium">
            {directory.length} active
          </span>
        </div>

        {loadingDirectory ? (
          <div className="py-6 text-center text-zinc-500 text-sm flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Loading directory...
          </div>
        ) : directory.length === 0 ? (
          <p className="py-6 text-center text-zinc-500 text-sm">
            No verified doctors registered on-chain yet.
          </p>
        ) : (
          <div className="divide-y divide-zinc-800">
            {directory.map((doc) => (
              <div
                key={doc.address}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-zinc-100">
                    {doc.name}{" "}
                    <span className="text-xs font-normal text-cyan-400">
                      • {doc.specialty}
                    </span>
                  </p>
                  <p className="text-xs font-mono text-zinc-500">
                    {doc.address}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={status === "signing" || isTxPending || !isAdminWallet}
                  onClick={() => handleRevoke(doc.address)}
                  className="text-xs font-bold text-red-400 hover:text-red-300 disabled:opacity-40 self-start sm:self-center"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
