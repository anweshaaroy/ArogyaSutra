"use client";

import {
  Activity,
  AlertCircle,
  CheckCircle,
  Clock,
  Download,
  FileText,
  History,
  KeyRound,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  ShieldX,
  Stethoscope,
  Tag,
  User,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { isAddress, parseAbiItem } from "viem";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useSignMessage,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import {
  CONTRACT_ADDRESS,
  MEDI_CHAIN_ABI,
  RECORD_CATEGORIES,
  formatWeb3Error,
} from "@/lib/contract";
import {
  computeFileHash,
  decryptFile,
  encryptAndSavePrivateKey,
  generateRsaKeyPair,
  getOrSignMasterKey,
  loadRsaPrivateKey,
  unwrapFileKeyWithMaster,
  unwrapFileKeyWithRsa,
  wrapFileKeyWithRsa,
} from "@/lib/crypto";
import { fetchFromIPFS } from "@/lib/ipfs";

const ACCESS_GRANTED_EVENT = parseAbiItem(
  "event AccessGranted(uint256 indexed recordId, address indexed doctor, uint256 expiresAt)",
);
const ACCESS_REVOKED_EVENT = parseAbiItem(
  "event AccessRevoked(uint256 indexed recordId, address indexed doctor)",
);
const RECORD_ACCESSED_EVENT = parseAbiItem(
  "event RecordAccessed(uint256 indexed recordId, address indexed doctor)",
);
const DOCTOR_VERIFIED_EVENT = parseAbiItem(
  "event DoctorVerified(address indexed doctor, string name, string specialty)",
);

interface VerifiedDoctorOption {
  address: `0x${string}`;
  name: string;
  specialty: string;
}

const ACCESS_DURATIONS = [
  { label: "Permanent", seconds: 0n },
  { label: "24 Hours", seconds: 86400n },
  { label: "7 Days", seconds: 604800n },
  { label: "30 Days", seconds: 2592000n },
] as const;

interface AuthorizedDoctor {
  address: `0x${string}`;
  name: string;
  specialty: string;
  expiresAt: bigint;
  isActive: boolean;
}

interface AuditLogEntry {
  key: string;
  recordId: bigint;
  fileName: string;
  doctorAddress: `0x${string}`;
  doctorName: string;
  doctorSpecialty: string;
  timestamp: number;
}

export default function PatientDashboard() {
  const [mounted, setMounted] = useState(false);
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { signMessageAsync } = useSignMessage();

  const [activeTab, setActiveTab] = useState<"records" | "audit">("records");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [grantingDoc, setGrantingDoc] = useState("");
  const [durationSeconds, setDurationSeconds] = useState<bigint>(0n);
  const [selectedRecord, setSelectedRecord] = useState<bigint | null>(null);
  const [isWrappingKey, setIsWrappingKey] = useState(false);
  const [registeringInbox, setRegisteringInbox] = useState(false);
  const [txError, setTxError] = useState("");
  const [txSuccess, setTxSuccess] = useState("");
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [verifiedDoctorList, setVerifiedDoctorList] = useState<
    VerifiedDoctorOption[]
  >([]);

  const loadVerifiedDoctors = useCallback(async () => {
    if (!publicClient || !CONTRACT_ADDRESS) return;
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

      setVerifiedDoctorList(
        profiles
          .filter((p) => p.isVerified)
          .map(({ address: docAddr, name, specialty }) => ({
            address: docAddr,
            name,
            specialty,
          })),
      );
    } catch (err) {
      console.error("Failed to load verified doctors:", err);
    }
  }, [publicClient]);

  useEffect(() => {
    if (selectedRecord !== null) {
      void loadVerifiedDoctors();
    }
  }, [selectedRecord, loadVerifiedDoctors]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const {
    data: onChainPubKey,
    isLoading: checkingInbox,
    refetch: refetchPubKey,
  } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "encryptionPublicKeys",
    args: address ? [address] : undefined,
    query: {
      enabled: Boolean(address),
    },
  });

  const { data: onChainEncPrivKey } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "encryptedPrivateKeys",
    args: address ? [address] : undefined,
    query: {
      enabled: Boolean(address),
    },
  });

  const {
    data: recordIds,
    isLoading: loadingIds,
    refetch: refetchRecords,
  } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getMyRecords",
    account: address,
    query: {
      enabled: Boolean(address),
    },
  });

  const {
    writeContractAsync,
    data: txHash,
    isPending: isSigning,
    reset: resetWrite,
  } = useWriteContract();
  const {
    isLoading: isTxPending,
    isSuccess: isConfirmed,
    error: receiptError,
  } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const handleEnableInbox = async () => {
    if (!address) return;
    setRegisteringInbox(true);
    setTxError("");
    try {
      const masterKey = await getOrSignMasterKey(address, signMessageAsync);
      const { publicKeyJson, privateKey } = await generateRsaKeyPair();
      const encryptedPrivateKey = await encryptAndSavePrivateKey(
        address,
        privateKey,
        masterKey,
      );
      await writeContractAsync({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "registerEncryptionKeys",
        args: [publicKeyJson, encryptedPrivateKey],
      });
      await refetchPubKey();
    } catch (err: unknown) {
      setTxError(
        formatWeb3Error(err, "Failed to enable encrypted inbox."),
      );
    } finally {
      setRegisteringInbox(false);
    }
  };

  const loadAuditLogs = useCallback(async () => {
    if (!publicClient || !CONTRACT_ADDRESS || !recordIds || recordIds.length === 0) {
      setAuditLogs([]);
      return;
    }
    setLoadingAudit(true);
    try {
      const myIdSet = new Set(recordIds.map((id) => id.toString()));
      const logs = await publicClient.getLogs({
        address: CONTRACT_ADDRESS,
        event: RECORD_ACCESSED_EVENT,
        fromBlock: 0n,
        toBlock: "latest",
      });

      const myLogs = logs.filter(
        (l) =>
          l.args.recordId !== undefined &&
          myIdSet.has(l.args.recordId.toString()),
      );

      const enriched = await Promise.all(
        myLogs.reverse().map(async (log, idx) => {
          const recordId = log.args.recordId!;
          const doctorAddr = log.args.doctor!;

          const [record, profile, block] = await Promise.all([
            publicClient.readContract({
              abi: MEDI_CHAIN_ABI,
              address: CONTRACT_ADDRESS,
              functionName: "records",
              args: [recordId],
            }),
            publicClient.readContract({
              abi: MEDI_CHAIN_ABI,
              address: CONTRACT_ADDRESS,
              functionName: "doctorProfiles",
              args: [doctorAddr],
            }),
            log.blockNumber
              ? publicClient.getBlock({ blockNumber: log.blockNumber })
              : Promise.resolve(null),
          ]);

          return {
            key: `${log.transactionHash}-${log.logIndex ?? idx}`,
            recordId,
            fileName: record[1],
            doctorAddress: doctorAddr,
            doctorName: profile[0] || "Verified Doctor",
            doctorSpecialty: profile[1] || "General",
            timestamp: block ? Number(block.timestamp) : 0,
          };
        }),
      );

      setAuditLogs(enriched);
    } catch (err) {
      console.error("Failed to load audit logs:", err);
    } finally {
      setLoadingAudit(false);
    }
  }, [publicClient, recordIds]);

  useEffect(() => {
    if (activeTab === "audit") {
      void loadAuditLogs();
    }
  }, [activeTab, loadAuditLogs, refreshNonce]);

  useEffect(() => {
    if (isConfirmed) {
      setTxSuccess("On-chain action confirmed.");
      setTxError("");
      setGrantingDoc("");
      setDurationSeconds(0n);
      setSelectedRecord(null);
      setRefreshNonce((prev) => prev + 1);
      refetchRecords();
      void refetchPubKey();
      const timer = setTimeout(() => setTxSuccess(""), 4000);
      return () => clearTimeout(timer);
    }
  }, [isConfirmed, refetchRecords, refetchPubKey]);

  useEffect(() => {
    if (receiptError) {
      setTxError(formatWeb3Error(receiptError, "Transaction failed on-chain."));
    }
  }, [receiptError]);

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRecord === null || !address || !publicClient) return;
    const trimmed = grantingDoc.trim();
    if (!isAddress(trimmed)) {
      setTxError("Please enter a valid doctor wallet address (0x...).");
      return;
    }

    setTxError("");
    setTxSuccess("");
    resetWrite();
    setIsWrappingKey(true);

    try {
      const doctorPublicKey = await publicClient.readContract({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "encryptionPublicKeys",
        args: [trimmed],
      });

      if (!doctorPublicKey) {
        setTxError(
          "This doctor has not enabled Zero-Trust Encryption yet. Ask them to open the Doctor Portal and click 'Enable Encrypted Access' once.",
        );
        return;
      }

      const record = await publicClient.readContract({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "records",
        args: [selectedRecord],
      });

      const ownerEncryptedKey = record[7];
      const isOwnerKeyRsa = record[8];

      const masterKey = await getOrSignMasterKey(address, signMessageAsync);

      let fileKey: CryptoKey;
      if (isOwnerKeyRsa) {
        const rsaPriv = await loadRsaPrivateKey(
          address,
          masterKey,
          onChainEncPrivKey,
        );
        if (!rsaPriv) {
          throw new Error("Patient RSA private key could not be restored.");
        }
        fileKey = await unwrapFileKeyWithRsa(ownerEncryptedKey, rsaPriv);
      } else {
        fileKey = await unwrapFileKeyWithMaster(ownerEncryptedKey, masterKey);
      }

      const doctorWrappedKey = await wrapFileKeyWithRsa(
        fileKey,
        doctorPublicKey,
      );

      await writeContractAsync({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "grantAccess",
        args: [selectedRecord, trimmed, durationSeconds, doctorWrappedKey],
      });
    } catch (err: unknown) {
      setTxError(
        formatWeb3Error(
          err,
          "Failed to grant access. Ensure the doctor is verified by Admin.",
        ),
      );
    } finally {
      setIsWrappingKey(false);
    }
  };

  const handleRevoke = async (recordId: bigint, doctor: `0x${string}`) => {
    setTxError("");
    setTxSuccess("");
    resetWrite();
    try {
      await writeContractAsync({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "revokeAccess",
        args: [recordId, doctor],
      });
    } catch (err: unknown) {
      setTxError(formatWeb3Error(err, "Failed to revoke access."));
    }
  };

  const exportAuditCsv = () => {
    if (auditLogs.length === 0) return;
    const header = "Record ID,File Name,Doctor Name,Specialty,Doctor Wallet,Accessed At";
    const rows = auditLogs.map((entry) =>
      [
        entry.recordId.toString(),
        `"${entry.fileName.replace(/"/g, '""')}"`,
        `"${entry.doctorName.replace(/"/g, '""')}"`,
        `"${entry.doctorSpecialty.replace(/"/g, '""')}"`,
        entry.doctorAddress,
        entry.timestamp > 0
          ? new Date(entry.timestamp * 1000).toISOString()
          : "Confirmed",
      ].join(","),
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "medichain-audit-log.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!mounted) {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold text-zinc-100 leading-tight">
            Your Medical Records
          </h2>
          <p className="text-zinc-400 font-medium">
            Manage your medical data and doctor permissions
          </p>
        </div>
        <div className="flex items-center justify-center p-12 text-zinc-500 bg-zinc-900/50 border border-zinc-800 rounded-2xl backdrop-blur-sm">
          <Loader2 className="animate-spin mr-2" /> Loading records...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-zinc-100 leading-tight">
            Your Medical Records
          </h2>
          <p className="text-zinc-400 font-medium">
            Manage your medical records, doctor permissions, and access history
          </p>
        </div>
        <Link
          href="/patient/upload"
          className="flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-500 text-white px-6 py-3 rounded-xl font-bold transition shadow-sm"
        >
          <Plus size={20} />
          <span>Upload Record</span>
        </Link>
      </div>

      {isConnected && !checkingInbox && !onChainPubKey && (
        <div className="bg-cyan-950/30 border border-cyan-800/50 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-cyan-900/40 rounded-xl text-cyan-400 border border-cyan-800/50">
              <KeyRound size={20} />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-zinc-100">
                Enable Encrypted Inbox (Receive Doctor Prescriptions)
              </h3>
              <p className="text-xs text-zinc-400 max-w-xl">
                Register your RSA-OAEP public key + encrypted cross-device
                backup on-chain so verified doctors can send you encrypted
                prescriptions and reports.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={registeringInbox || isTxPending}
            onClick={handleEnableInbox}
            className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 disabled:bg-zinc-800 text-white text-sm font-bold rounded-xl transition shrink-0 flex items-center gap-2"
          >
            {registeringInbox && (
              <Loader2 size={16} className="animate-spin" />
            )}
            {registeringInbox ? "Registering..." : "Enable Encrypted Inbox"}
          </button>
        </div>
      )}

      {isConnected && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("records")}
              className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors ${
                activeTab === "records"
                  ? "bg-cyan-600 text-white"
                  : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
              }`}
            >
              <FileText size={16} />
              My Records
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("audit")}
              className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors ${
                activeTab === "audit"
                  ? "bg-cyan-600 text-white"
                  : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
              }`}
            >
              <History size={16} />
              Access History
            </button>
          </div>

          {activeTab === "records" && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                  type="text"
                  placeholder="Search records..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-zinc-900/70 border border-zinc-800 text-zinc-200 pl-8 pr-3 py-1.5 rounded-lg text-xs outline-none focus:border-cyan-500 placeholder:text-zinc-600 w-full sm:w-44"
                />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {["All", ...RECORD_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      categoryFilter === cat
                        ? "bg-cyan-950/60 border-cyan-500 text-cyan-300"
                        : "bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {txSuccess && (
        <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl p-4 flex items-center gap-3 text-emerald-400">
          <CheckCircle size={20} className="shrink-0" />
          <span className="text-sm font-medium">{txSuccess}</span>
        </div>
      )}

      {txError && selectedRecord === null && (
        <div className="bg-red-950/40 border border-red-800/60 rounded-xl p-4 flex items-center gap-3 text-red-400">
          <AlertCircle size={20} className="shrink-0" />
          <span className="text-sm font-medium break-all">{txError}</span>
        </div>
      )}

      {!isConnected ? (
        <div className="p-16 text-center border-2 border-dashed border-zinc-800 rounded-2xl bg-zinc-900/30">
          <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mx-auto text-cyan-400 mb-4 border border-zinc-800">
            <Wallet size={30} />
          </div>
          <h3 className="text-lg font-bold text-zinc-100 mb-1">
            Connect your wallet
          </h3>
          <p className="text-zinc-500">
            Connect your Patient MetaMask account to view and manage your
            encrypted medical records.
          </p>
        </div>
      ) : activeTab === "audit" ? (
        <div className="bg-zinc-900/50 rounded-2xl border border-zinc-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Activity size={20} className="text-cyan-400" />
              <h3 className="text-lg font-bold text-zinc-100">
                On-Chain Access Audit Log
              </h3>
            </div>
            <div className="flex items-center gap-3">
              {auditLogs.length > 0 && (
                <button
                  type="button"
                  onClick={exportAuditCsv}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition"
                >
                  <Download size={13} />
                  Export CSV
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadAuditLogs()}
                className="text-xs font-semibold text-cyan-400 hover:underline"
              >
                Refresh
              </button>
            </div>
          </div>

          {loadingAudit ? (
            <div className="py-10 text-center text-zinc-500 flex items-center justify-center gap-2">
              <Loader2 size={18} className="animate-spin" /> Loading audit
              logs...
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 text-sm">
              No doctor has accessed your records yet.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800">
              {auditLogs.map((entry) => (
                <div
                  key={entry.key}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-zinc-100">
                      {entry.doctorName}{" "}
                      <span className="text-xs font-normal text-cyan-400">
                        • {entry.doctorSpecialty}
                      </span>
                    </p>
                    <p className="text-xs text-zinc-400">
                      Accessed{" "}
                      <span className="font-semibold text-zinc-200">
                        {entry.fileName}
                      </span>{" "}
                      (Record #{entry.recordId.toString()})
                    </p>
                    <p className="text-[11px] font-mono text-zinc-500">
                      {entry.doctorAddress}
                    </p>
                  </div>
                  <div className="text-xs text-zinc-400 flex items-center gap-1.5 shrink-0">
                    <Clock size={14} />
                    {entry.timestamp > 0
                      ? new Date(entry.timestamp * 1000).toLocaleString()
                      : "Confirmed on-chain"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6">
          {loadingIds ? (
            <div className="flex items-center justify-center p-12 text-zinc-500 bg-zinc-900/50 border border-zinc-800 rounded-2xl backdrop-blur-sm">
              <Loader2 className="animate-spin mr-2" /> Loading records...
            </div>
          ) : recordIds && recordIds.length > 0 ? (
            recordIds.map((id) => (
              <RecordItem
                key={id.toString()}
                id={id}
                patientAddress={address!}
                onChainEncPrivKey={onChainEncPrivKey}
                categoryFilter={categoryFilter}
                searchQuery={searchQuery}
                refreshNonce={refreshNonce}
                isTxBusy={isSigning || isTxPending || isWrappingKey}
                onGrant={() => {
                  setTxError("");
                  setSelectedRecord(id);
                }}
                onRevoke={handleRevoke}
              />
            ))
          ) : (
            <div className="p-16 text-center border-2 border-dashed border-zinc-800 rounded-2xl bg-zinc-900/30">
              <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mx-auto text-zinc-600 mb-4 border border-zinc-800">
                <FileText size={32} />
              </div>
              <h3 className="text-lg font-bold text-zinc-100 mb-1">
                No records found
              </h3>
              <p className="text-zinc-500 mb-6">
                You haven&apos;t uploaded any medical records yet.
              </p>
              <Link
                href="/patient/upload"
                className="text-cyan-400 font-bold hover:text-cyan-300 hover:underline transition-colors"
              >
                Start by uploading your first record
              </Link>
            </div>
          )}
        </div>
      )}

      {selectedRecord !== null && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleGrant}
            className="bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl w-full max-w-md p-8 space-y-5"
          >
            <div>
              <h3 className="text-xl font-bold mb-1 text-zinc-100">
                Grant Access (Record #{selectedRecord.toString()})
              </h3>
              <p className="text-zinc-400 text-sm font-medium">
                Enter a verified doctor&apos;s wallet address and choose how
                long they can access this record.
              </p>
            </div>

            {verifiedDoctorList.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">
                  Select Verified Doctor
                </label>
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {verifiedDoctorList.map((doc) => {
                    const isSelected =
                      grantingDoc.toLowerCase() === doc.address.toLowerCase();
                    return (
                      <button
                        key={doc.address}
                        type="button"
                        onClick={() => setGrantingDoc(doc.address)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                          isSelected
                            ? "bg-cyan-950/60 border-cyan-500 text-cyan-200"
                            : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">
                            {doc.name}
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            {doc.specialty}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                          {doc.address.slice(0, 6)}...{doc.address.slice(-4)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">
                Or Enter Doctor Wallet Address
              </label>
              <input
                type="text"
                placeholder="0x..."
                className="w-full bg-zinc-900 border border-zinc-800 text-zinc-100 p-4 rounded-xl font-mono text-sm focus:ring-2 focus:ring-cyan-500 outline-none placeholder:text-zinc-600 transition-all"
                value={grantingDoc}
                onChange={(e) => setGrantingDoc(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">
                Access Duration
              </label>
              <div className="grid grid-cols-2 gap-2">
                {ACCESS_DURATIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setDurationSeconds(opt.seconds)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                      durationSeconds === opt.seconds
                        ? "bg-cyan-950/60 border-cyan-500 text-cyan-300"
                        : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {txError && (
              <div className="bg-red-950/40 border border-red-800/60 rounded-lg p-3 flex items-start gap-2 text-red-400 text-xs">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span className="break-all">{txError}</span>
              </div>
            )}

            <div className="flex gap-4 pt-1">
              <button
                type="button"
                disabled={isWrappingKey || isSigning || isTxPending}
                onClick={() => {
                  setSelectedRecord(null);
                  setTxError("");
                }}
                className="flex-1 px-6 py-3 border border-zinc-700 bg-zinc-900 text-zinc-300 rounded-xl font-bold hover:bg-zinc-800 disabled:opacity-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  !grantingDoc.trim() ||
                  isWrappingKey ||
                  isSigning ||
                  isTxPending
                }
                className="flex-1 px-6 py-3 bg-cyan-600 text-white rounded-xl font-bold hover:bg-cyan-500 disabled:bg-zinc-800 disabled:text-zinc-500 transition shadow-sm"
              >
                {isWrappingKey
                  ? "Encrypting Key..."
                  : isSigning
                    ? "Confirm in Wallet..."
                    : isTxPending
                      ? "Granting..."
                      : "Grant Access"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function RecordItem({
  id,
  patientAddress,
  onChainEncPrivKey,
  categoryFilter,
  searchQuery,
  refreshNonce,
  isTxBusy,
  onGrant,
  onRevoke,
}: {
  id: bigint;
  patientAddress: `0x${string}`;
  onChainEncPrivKey?: string;
  categoryFilter: string;
  searchQuery: string;
  refreshNonce: number;
  isTxBusy: boolean;
  onGrant: () => void;
  onRevoke: (id: bigint, doc: `0x${string}`) => void;
}) {
  const publicClient = usePublicClient();
  const { signMessageAsync } = useSignMessage();
  const [authorizedDoctors, setAuthorizedDoctors] = useState<
    AuthorizedDoctor[]
  >([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const {
    data: record,
    error,
    isLoading,
  } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "records",
    args: [id],
  });

  const loadAuthorizedDoctors = useCallback(async () => {
    if (!publicClient || !CONTRACT_ADDRESS) return;
    setLoadingDoctors(true);
    try {
      const [grantedLogs, revokedLogs] = await Promise.all([
        publicClient.getLogs({
          address: CONTRACT_ADDRESS,
          event: ACCESS_GRANTED_EVENT,
          args: { recordId: id },
          fromBlock: 0n,
          toBlock: "latest",
        }),
        publicClient.getLogs({
          address: CONTRACT_ADDRESS,
          event: ACCESS_REVOKED_EVENT,
          args: { recordId: id },
          fromBlock: 0n,
          toBlock: "latest",
        }),
      ]);

      const stateByDoctor = new Map<
        string,
        {
          address: `0x${string}`;
          block: bigint;
          logIndex: number;
          granted: boolean;
          expiresAt: bigint;
        }
      >();

      for (const log of grantedLogs) {
        const doc = log.args.doctor;
        if (!doc) continue;
        const key = doc.toLowerCase();
        const prev = stateByDoctor.get(key);
        const block = log.blockNumber ?? 0n;
        const logIndex = log.logIndex ?? 0;
        if (
          !prev ||
          block > prev.block ||
          (block === prev.block && logIndex > prev.logIndex)
        ) {
          stateByDoctor.set(key, {
            address: doc,
            block,
            logIndex,
            granted: true,
            expiresAt: log.args.expiresAt ?? 0n,
          });
        }
      }

      for (const log of revokedLogs) {
        const doc = log.args.doctor;
        if (!doc) continue;
        const key = doc.toLowerCase();
        const prev = stateByDoctor.get(key);
        const block = log.blockNumber ?? 0n;
        const logIndex = log.logIndex ?? 0;
        if (
          !prev ||
          block > prev.block ||
          (block === prev.block && logIndex > prev.logIndex)
        ) {
          stateByDoctor.set(key, {
            address: doc,
            block,
            logIndex,
            granted: false,
            expiresAt: 0n,
          });
        }
      }

      const activeEntries = Array.from(stateByDoctor.values()).filter(
        (v) => v.granted,
      );

      const enriched = await Promise.all(
        activeEntries.map(async (entry) => {
          const [profile, isActive] = await Promise.all([
            publicClient.readContract({
              abi: MEDI_CHAIN_ABI,
              address: CONTRACT_ADDRESS,
              functionName: "doctorProfiles",
              args: [entry.address],
            }),
            publicClient.readContract({
              abi: MEDI_CHAIN_ABI,
              address: CONTRACT_ADDRESS,
              functionName: "hasAccess",
              args: [id, entry.address],
            }),
          ]);
          return {
            address: entry.address,
            name: profile[0] || "Verified Doctor",
            specialty: profile[1] || "General",
            expiresAt: entry.expiresAt,
            isActive,
          };
        }),
      );

      setAuthorizedDoctors(enriched);
    } catch (err) {
      console.error("Failed to load doctor permissions:", err);
    } finally {
      setLoadingDoctors(false);
    }
  }, [publicClient, id]);

  useEffect(() => {
    void loadAuthorizedDoctors();
  }, [loadAuthorizedDoctors, refreshNonce]);

  if (error) console.error("Error fetching record:", error);

  if (isLoading) {
    return (
      <div className="p-8 bg-zinc-900/50 rounded-2xl border border-zinc-800 animate-pulse text-zinc-500">
        Loading record {id.toString()}...
      </div>
    );
  }

  if (!record) return null;
  const [
    cid,
    fileName,
    category,
    expectedHash,
    timestamp,
    patient,
    uploadedBy,
    ownerEncryptedKey,
    isOwnerKeyRsa,
  ] = record;

  if (categoryFilter !== "All" && category !== categoryFilter) {
    return null;
  }
  if (
    searchQuery.trim() &&
    !fileName.toLowerCase().includes(searchQuery.trim().toLowerCase())
  ) {
    return null;
  }

  const isDoctorIssued = uploadedBy.toLowerCase() !== patient.toLowerCase();

  const handlePatientDownload = async () => {
    setDownloading(true);
    setDownloadError("");
    try {
      const masterKey = await getOrSignMasterKey(
        patientAddress,
        signMessageAsync,
      );

      let fileKey: CryptoKey;
      if (isOwnerKeyRsa) {
        const rsaPriv = await loadRsaPrivateKey(
          patientAddress,
          masterKey,
          onChainEncPrivKey,
        );
        if (!rsaPriv) {
          throw new Error("Patient RSA private key could not be restored.");
        }
        fileKey = await unwrapFileKeyWithRsa(ownerEncryptedKey, rsaPriv);
      } else {
        fileKey = await unwrapFileKeyWithMaster(ownerEncryptedKey, masterKey);
      }

      const encryptedBuffer = await fetchFromIPFS(cid);
      const decryptedBuffer = await decryptFile(encryptedBuffer, fileKey);
      const actualHash = await computeFileHash(decryptedBuffer);
      if (actualHash.toLowerCase() !== expectedHash.toLowerCase()) {
        throw new Error(
          "SHA-256 integrity check failed! File may have been tampered with.",
        );
      }

      const blob = new Blob([decryptedBuffer]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setDownloadError(formatWeb3Error(err, "Failed to decrypt record."));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-zinc-900/50 p-6 rounded-2xl border border-zinc-800 shadow-sm transition-all hover:bg-zinc-900/80 hover:border-zinc-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-cyan-900/20 border border-cyan-800/50 rounded-xl text-cyan-400">
            <FileText size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap mb-1">
              <h4 className="text-lg font-bold text-zinc-100 leading-tight">
                {fileName}
              </h4>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 bg-cyan-950/50 border border-cyan-800/50 px-2.5 py-0.5 rounded-full">
                <Tag size={11} />
                {category || "General"}
              </span>
              {isDoctorIssued && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 bg-violet-950/50 border border-violet-800/50 px-2.5 py-0.5 rounded-full">
                  <Stethoscope size={11} />
                  Doctor Issued
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-500 font-medium">
              <span className="flex items-center gap-1">
                <Clock size={14} />
                {new Date(Number(timestamp) * 1000).toLocaleDateString()}
              </span>
              <span className="flex items-center gap-1 text-emerald-500/80">
                <ShieldCheck size={14} />
                SHA-256 Protected • IPFS
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            disabled={downloading}
            onClick={handlePatientDownload}
            className="flex items-center justify-center gap-2 px-4 py-2 border border-zinc-700 hover:border-emerald-500/50 text-emerald-400 font-medium rounded-xl hover:bg-emerald-950/30 disabled:opacity-50 transition-colors shadow-sm"
          >
            {downloading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Download size={16} />
            )}
            {downloading ? "Decrypting..." : "Download"}
          </button>
          <button
            type="button"
            onClick={onGrant}
            className="flex items-center justify-center gap-2 px-5 py-2 border border-zinc-700 hover:border-cyan-500/50 text-cyan-400 font-medium rounded-xl hover:bg-cyan-950/30 transition-colors shadow-sm"
          >
            <User size={18} />
            Manage Access
          </button>
        </div>
      </div>

      {downloadError && (
        <div className="mt-4 bg-red-950/40 border border-red-800/60 rounded-lg p-3 flex items-start gap-2 text-red-400 text-xs">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span className="break-all">{downloadError}</span>
        </div>
      )}

      <div className="mt-6 pt-6 border-t border-zinc-800">
        <div className="flex items-center gap-2 mb-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">
          Who has access?
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="bg-zinc-800 border border-zinc-700 text-zinc-300 px-3 py-1.5 rounded-lg flex items-center font-mono font-medium shadow-sm">
            You (Owner)
          </span>

          {loadingDoctors ? (
            <span className="text-xs text-zinc-500 flex items-center gap-1.5 ml-2">
              <Loader2 size={14} className="animate-spin" /> Checking
              permissions...
            </span>
          ) : authorizedDoctors.length > 0 ? (
            authorizedDoctors.map((doc) => (
              <span
                key={doc.address}
                className={`border px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs shadow-sm ${
                  doc.isActive
                    ? "bg-cyan-950/40 border-cyan-800/50 text-cyan-200"
                    : "bg-zinc-900 border-zinc-700 text-zinc-400"
                }`}
              >
                <span className="font-semibold">{doc.name}</span>
                <span className="text-zinc-400">({doc.specialty})</span>
                <span className="font-mono text-[11px] text-zinc-400">
                  {doc.address.slice(0, 6)}...{doc.address.slice(-4)}
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-zinc-900/80 text-zinc-300">
                  {!doc.isActive
                    ? "Expired"
                    : doc.expiresAt === 0n
                      ? "Permanent"
                      : `Until ${new Date(Number(doc.expiresAt) * 1000).toLocaleDateString()}`}
                </span>
                <button
                  type="button"
                  disabled={isTxBusy}
                  onClick={() => onRevoke(id, doc.address)}
                  title="Revoke access"
                  className="text-red-400 hover:text-red-300 disabled:opacity-50 transition-colors"
                >
                  <ShieldX size={14} />
                </button>
              </span>
            ))
          ) : (
            <p className="text-zinc-600 italic font-medium ml-2 self-center">
              Click Manage Access to add verified doctors
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
