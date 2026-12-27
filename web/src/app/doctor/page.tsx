"use client";

import {
  AlertCircle,
  CheckCircle,
  Clock,
  Download,
  Eye,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Tag,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { isAddress, parseAbiItem } from "viem";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useSignMessage,
  useWriteContract,
} from "wagmi";
import {
  CONTRACT_ADDRESS,
  MEDI_CHAIN_ABI,
  RECORD_CATEGORIES,
} from "@/lib/contract";
import {
  computeFileHash,
  decryptFile,
  encryptAndSavePrivateKey,
  encryptFile,
  generateFileKey,
  generateRsaKeyPair,
  getOrSignMasterKey,
  loadRsaPrivateKey,
  unwrapFileKeyWithRsa,
  wrapFileKeyWithRsa,
} from "@/lib/crypto";
import { fetchFromIPFS, uploadToIPFS } from "@/lib/ipfs";

const ACCESS_GRANTED_EVENT = parseAbiItem(
  "event AccessGranted(uint256 indexed recordId, address indexed doctor, uint256 expiresAt)",
);

interface PreviewState {
  url: string;
  fileName: string;
  mimeType: string;
  hashVerified: boolean;
}

function getMimeType(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".txt") || lower.endsWith(".csv")) return "text/plain";
  return "application/octet-stream";
}

export default function DoctorDashboard() {
  const [mounted, setMounted] = useState(false);
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { writeContractAsync } = useWriteContract();

  const [patientAddress, setPatientAddress] = useState("");
  const [activePatient, setActivePatient] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [registeringKey, setRegisteringKey] = useState(false);
  const [sharedPatients, setSharedPatients] = useState<`0x${string}`[]>([]);
  const publicClient = usePublicClient();

  // Two-way Doctor -> Patient upload modal state
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [issueFile, setIssueFile] = useState<File | null>(null);
  const [issueCategory, setIssueCategory] = useState<string>("Prescription");
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const { data: doctorProfile, isLoading: checkingDoctor } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "doctorProfiles",
    args: address ? [address] : undefined,
    query: {
      enabled: Boolean(address),
    },
  });

  const {
    data: onChainPubKey,
    isLoading: checkingPubKey,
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

  const { data: onChainEncPrivKey, refetch: refetchEncPrivKey } =
    useReadContract({
      abi: MEDI_CHAIN_ABI,
      address: CONTRACT_ADDRESS,
      functionName: "encryptedPrivateKeys",
      args: address ? [address] : undefined,
      query: {
        enabled: Boolean(address),
      },
    });

  const { data: patientPublicKey } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "encryptionPublicKeys",
    args: isAddress(activePatient) ? [activePatient] : undefined,
    query: {
      enabled: isAddress(activePatient),
    },
  });

  const doctorName = doctorProfile?.[0];
  const doctorSpecialty = doctorProfile?.[1];
  const isVerifiedDoctor = Boolean(doctorProfile?.[2]);
  const isEncryptionReady = Boolean(onChainPubKey);

  const {
    data: recordIds,
    isLoading: loadingIds,
    refetch: refetchPatientRecords,
  } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getMyRecords",
    account: isAddress(activePatient) ? activePatient : undefined,
    query: {
      enabled: isAddress(activePatient),
    },
  });

  const loadSharedPatients = useCallback(async () => {
    if (!publicClient || !CONTRACT_ADDRESS || !address) {
      setSharedPatients([]);
      return;
    }
    try {
      const logs = await publicClient.getLogs({
        address: CONTRACT_ADDRESS,
        event: ACCESS_GRANTED_EVENT,
        args: { doctor: address },
        fromBlock: 0n,
        toBlock: "latest",
      });

      const recordIds = Array.from(
        new Set(
          logs
            .map((l) => l.args.recordId)
            .filter((id): id is bigint => id !== undefined),
        ),
      );

      const records = await Promise.all(
        recordIds.map((id) =>
          publicClient.readContract({
            abi: MEDI_CHAIN_ABI,
            address: CONTRACT_ADDRESS,
            functionName: "records",
            args: [id],
          }),
        ),
      );

      const patients = Array.from(
        new Set(records.map((r) => r[5])),
      ) as `0x${string}`[];
      setSharedPatients(patients);
    } catch (err) {
      console.error("Failed to load shared patients:", err);
    }
  }, [publicClient, address]);

  useEffect(() => {
    if (mounted && isConnected && isVerifiedDoctor) {
      void loadSharedPatients();
    }
  }, [mounted, isConnected, isVerifiedDoctor, loadSharedPatients]);

  const handleEnableEncryption = async () => {
    if (!address) return;
    setRegisteringKey(true);
    setError("");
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
      await Promise.all([refetchPubKey(), refetchEncPrivKey()]);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to register encryption key.",
      );
    } finally {
      setRegisteringKey(false);
    }
  };

  const handleIssueRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !issueFile ||
      !isAddress(activePatient) ||
      !patientPublicKey ||
      !onChainPubKey
    ) {
      return;
    }

    setIssuing(true);
    setIssueError("");
    try {
      const buffer = await issueFile.arrayBuffer();
      const fileHash = await computeFileHash(buffer);
      const fileKey = await generateFileKey();
      const encryptedBuffer = await encryptFile(buffer, fileKey);
      const cid = await uploadToIPFS(new Blob([encryptedBuffer]));

      const [patientWrappedKey, doctorWrappedKey] = await Promise.all([
        wrapFileKeyWithRsa(fileKey, patientPublicKey),
        wrapFileKeyWithRsa(fileKey, onChainPubKey),
      ]);

      await writeContractAsync({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "uploadRecordForPatient",
        args: [
          activePatient,
          cid,
          issueFile.name,
          issueCategory,
          fileHash,
          patientWrappedKey,
          doctorWrappedKey,
        ],
      });

      setShowIssueModal(false);
      setIssueFile(null);
      setSuccessMsg(
        `Encrypted ${issueCategory} issued to patient ${activePatient.slice(0, 6)}...${activePatient.slice(-4)}!`,
      );
      await refetchPatientRecords();
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err: unknown) {
      setIssueError(
        err instanceof Error ? err.message : "Failed to issue record.",
      );
    } finally {
      setIssuing(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = patientAddress.trim();
    if (!isAddress(trimmed)) {
      setError("Please enter a valid Ethereum wallet address (0x...).");
      return;
    }
    setError("");
    setActivePatient(trimmed);
  };

  const closePreview = () => {
    if (preview) {
      URL.revokeObjectURL(preview.url);
      setPreview(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-md space-y-2">
          <h2 className="text-3xl font-bold text-zinc-100">Doctor Portal</h2>
          {mounted && isConnected && isVerifiedDoctor ? (
            <p className="text-sm text-cyan-400 font-medium flex items-center gap-1.5">
              <Stethoscope size={16} />
              {doctorName} • {doctorSpecialty}
            </p>
          ) : (
            <p className="text-zinc-400 font-medium">
              Access medical records shared with you by patients
            </p>
          )}
        </div>

        <form
          onSubmit={handleSearch}
          className="flex-1 max-w-lg bg-zinc-900/50 p-3 rounded-2xl border border-zinc-800 shadow-sm flex items-center gap-3 backdrop-blur-sm"
        >
          <div className="text-zinc-500 pl-2">
            <Search size={22} />
          </div>
          <input
            type="text"
            placeholder="Enter patient wallet address (0x...)"
            className="flex-1 bg-transparent outline-none text-zinc-100 font-mono text-sm placeholder:text-zinc-600 focus:ring-0"
            value={patientAddress}
            onChange={(e) => setPatientAddress(e.target.value)}
          />
          <button
            type="submit"
            className="bg-cyan-600 hover:bg-cyan-500 text-white px-6 py-2 rounded-xl font-bold transition shadow-sm"
          >
            Search
          </button>
        </form>
      </div>

      {mounted && (!isConnected || (!checkingDoctor && !isVerifiedDoctor)) && (
        <div className="bg-amber-950/30 border border-amber-800/50 rounded-xl p-4 flex items-start gap-3 text-amber-300">
          <ShieldAlert size={20} className="shrink-0 mt-0.5 text-amber-400" />
          <div className="text-sm space-y-1">
            <p className="font-semibold">
              {!isConnected
                ? "Wallet not connected"
                : "Doctor wallet not verified"}
            </p>
            <p className="text-amber-300/80">
              {!isConnected
                ? "Connect your verified Doctor MetaMask account to decrypt shared patient records."
                : "Your connected address has not been verified by the hospital Admin yet."}
            </p>
          </div>
        </div>
      )}

      {mounted &&
        isConnected &&
        isVerifiedDoctor &&
        !checkingPubKey &&
        !isEncryptionReady && (
          <div className="bg-cyan-950/30 border border-cyan-800/50 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-cyan-900/40 rounded-xl text-cyan-400 border border-cyan-800/50">
                <KeyRound size={20} />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-zinc-100">
                  Enable Zero-Trust Encrypted Access
                </h3>
                <p className="text-xs text-zinc-400 max-w-xl">
                  Generate your RSA-OAEP encryption keypair with encrypted
                  cross-device backup on-chain so patients can securely share
                  file keys with you.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={registeringKey}
              onClick={handleEnableEncryption}
              className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 disabled:bg-zinc-800 text-white text-sm font-bold rounded-xl transition shrink-0 flex items-center gap-2"
            >
              {registeringKey && <Loader2 size={16} className="animate-spin" />}
              {registeringKey
                ? "Registering..."
                : "Enable Encrypted Access"}
            </button>
          </div>
        )}

      {successMsg && (
        <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl p-4 flex items-center gap-3 text-emerald-400">
          <CheckCircle size={20} className="shrink-0" />
          <span className="text-sm font-medium">{successMsg}</span>
        </div>
      )}

      {mounted && isConnected && isVerifiedDoctor && sharedPatients.length > 0 && (
        <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider mr-2">
            Shared Patients:
          </span>
          {sharedPatients.map((pat) => (
            <button
              key={pat}
              type="button"
              onClick={() => {
                setPatientAddress(pat);
                setActivePatient(pat);
                setError("");
              }}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs border transition-colors ${
                activePatient.toLowerCase() === pat.toLowerCase()
                  ? "bg-cyan-950/60 border-cyan-500 text-cyan-300"
                  : "bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-cyan-500/50"
              }`}
            >
              {pat.slice(0, 6)}...{pat.slice(-4)}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="text-red-400 text-sm font-medium bg-red-950/40 border border-red-800/60 p-4 rounded-xl flex items-center gap-2">
          <AlertCircle size={18} className="shrink-0" />
          <span className="break-all">{error}</span>
        </div>
      )}

      <div className="grid gap-6">
        {!activePatient ? (
          <div className="p-16 text-center border-2 border-dashed border-zinc-800 rounded-3xl bg-zinc-900/30">
            <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mx-auto text-zinc-600 mb-4 shadow-sm border border-zinc-800">
              <Search size={32} />
            </div>
            <h3 className="text-lg font-bold text-zinc-100">
              Start by searching for a patient
            </h3>
            <p className="text-zinc-500 font-medium max-w-xs mx-auto mt-2">
              Enter the address of a patient to view shared records or send an
              encrypted prescription
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-900/40 border border-zinc-800 rounded-2xl p-4">
              <div>
                <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">
                  Active Patient
                </h3>
                <p className="text-sm font-mono text-zinc-200 mt-0.5">
                  {activePatient}
                </p>
              </div>
              {isVerifiedDoctor && isEncryptionReady && (
                <button
                  type="button"
                  disabled={!patientPublicKey}
                  onClick={() => {
                    setIssueError("");
                    setShowIssueModal(true);
                  }}
                  title={
                    patientPublicKey
                      ? "Send encrypted prescription or report to this patient"
                      : "Patient must click Enable Encrypted Inbox on their Patient Portal first"
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-cyan-600 hover:bg-cyan-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-bold rounded-xl transition shadow-sm"
                >
                  <Send size={16} />
                  {patientPublicKey
                    ? "Send Prescription / Report"
                    : "Patient Inbox Not Enabled"}
                </button>
              )}
            </div>

            {loadingIds ? (
              <div className="flex items-center justify-center p-12 text-zinc-500 bg-zinc-900/50 border border-zinc-800 rounded-2xl shadow-sm backdrop-blur-sm">
                <Loader2 className="animate-spin mr-2" /> Searching for record
                IDs...
              </div>
            ) : recordIds && recordIds.length > 0 ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 flex-wrap px-1">
                  {["All", ...RECORD_CATEGORIES].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                        categoryFilter === cat
                          ? "bg-cyan-950/60 border-cyan-500 text-cyan-300"
                          : "bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                {recordIds.map((id) => (
                  <DoctorRecordItem
                    key={id.toString()}
                    id={id}
                    categoryFilter={categoryFilter}
                    doctorAddress={address}
                    onChainEncPrivKey={onChainEncPrivKey}
                    isVerifiedDoctor={isVerifiedDoctor}
                    isEncryptionReady={isEncryptionReady}
                    onPreview={(state) => setPreview(state)}
                  />
                ))}
              </div>
            ) : (
              <div className="p-12 text-center bg-zinc-900/40 rounded-2xl border border-zinc-800 flex flex-col items-center">
                <AlertCircle size={40} className="text-amber-500/80 mb-4" />
                <h3 className="text-lg font-extrabold text-zinc-100 mb-1">
                  No shared records found
                </h3>
                <p className="text-zinc-400 max-w-md font-medium text-sm">
                  Either the patient has not uploaded any records, or they have
                  not granted your wallet access yet.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {showIssueModal && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleIssueRecord}
            className="bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl w-full max-w-md p-8 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-zinc-100">
                Send Record to Patient
              </h3>
              <button
                type="button"
                onClick={() => setShowIssueModal(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              File will be hashed (SHA-256), encrypted with AES-256-GCM, and
              wrapped with the patient&apos;s RSA-OAEP public key.
            </p>

            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">
                Category
              </label>
              <div className="grid grid-cols-2 gap-2">
                {RECORD_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setIssueCategory(cat)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      issueCategory === cat
                        ? "bg-cyan-950/60 border-cyan-500 text-cyan-300"
                        : "bg-zinc-900 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-2 border-dashed border-zinc-800 bg-zinc-900/40 rounded-xl p-6 text-center relative">
              <input
                type="file"
                onChange={(e) => setIssueFile(e.target.files?.[0] || null)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                required
              />
              <Upload size={22} className="mx-auto text-cyan-400 mb-2" />
              <p className="text-sm font-medium text-zinc-200">
                {issueFile ? issueFile.name : "Select Prescription / Report"}
              </p>
            </div>

            {issueError && (
              <div className="bg-red-950/40 border border-red-800/60 rounded-lg p-3 text-red-400 text-xs break-all">
                {issueError}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                disabled={issuing}
                onClick={() => setShowIssueModal(false)}
                className="flex-1 py-3 border border-zinc-700 bg-zinc-900 text-zinc-300 rounded-xl font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!issueFile || issuing}
                className="flex-1 py-3 bg-cyan-600 hover:bg-cyan-500 disabled:bg-zinc-800 text-white rounded-xl font-bold flex items-center justify-center gap-2"
              >
                {issuing && <Loader2 size={16} className="animate-spin" />}
                {issuing ? "Sending..." : "Encrypt & Send"}
              </button>
            </div>
          </form>
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <FileText size={20} className="text-cyan-400 shrink-0" />
                <h3 className="font-bold text-zinc-100 truncate">
                  {preview.fileName}
                </h3>
                {preview.hashVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 bg-emerald-950/50 border border-emerald-800/60 px-2.5 py-0.5 rounded-full shrink-0">
                    <ShieldCheck size={12} /> SHA-256 Verified
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={preview.url}
                  download={preview.fileName}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-lg transition"
                >
                  <Download size={14} />
                  Download
                </a>
                <button
                  type="button"
                  onClick={closePreview}
                  className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6 bg-zinc-900/40 flex items-center justify-center min-h-[400px]">
              {preview.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview.url}
                  alt={preview.fileName}
                  className="max-w-full max-h-[70vh] rounded-lg object-contain shadow-lg"
                />
              ) : preview.mimeType === "application/pdf" ||
                preview.mimeType === "text/plain" ? (
                <iframe
                  src={preview.url}
                  title={preview.fileName}
                  className="w-full h-[70vh] rounded-lg border border-zinc-800 bg-white"
                />
              ) : (
                <div className="text-center space-y-3">
                  <p className="text-sm text-zinc-400">
                    In-browser preview is not available for this file type.
                  </p>
                  <a
                    href={preview.url}
                    download={preview.fileName}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold rounded-xl transition"
                  >
                    <Download size={16} />
                    Download Decrypted File
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DoctorRecordItem({
  id,
  categoryFilter,
  doctorAddress,
  onChainEncPrivKey,
  isVerifiedDoctor,
  isEncryptionReady,
  onPreview,
}: {
  id: bigint;
  categoryFilter: string;
  doctorAddress?: `0x${string}`;
  onChainEncPrivKey?: string;
  isVerifiedDoctor: boolean;
  isEncryptionReady: boolean;
  onPreview: (state: PreviewState) => void;
}) {
  const publicClient = usePublicClient();
  const { signMessageAsync } = useSignMessage();
  const { writeContractAsync } = useWriteContract();
  const [busyMode, setBusyMode] = useState<"idle" | "preview" | "download">(
    "idle",
  );
  const [verifiedHash, setVerifiedHash] = useState(false);
  const [itemError, setItemError] = useState("");

  const { data: record } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "records",
    args: [id],
  });

  const { data: hasPermission, isLoading: checkingPermission } =
    useReadContract({
      abi: MEDI_CHAIN_ABI,
      address: CONTRACT_ADDRESS,
      functionName: "hasAccess",
      args: doctorAddress ? [id, doctorAddress] : undefined,
      query: {
        enabled: Boolean(doctorAddress),
      },
    });

  const { data: expiresAt } = useReadContract({
    abi: MEDI_CHAIN_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "permissionExpiry",
    args: doctorAddress ? [id, doctorAddress] : undefined,
    query: {
      enabled: Boolean(doctorAddress),
    },
  });

  const canAccess =
    Boolean(hasPermission) && isVerifiedDoctor && isEncryptionReady;
  const category = record?.[2] || "General";

  if (categoryFilter !== "All" && category !== categoryFilter) {
    return null;
  }

  const handleRetrieve = async (mode: "preview" | "download") => {
    if (!canAccess || !publicClient || !doctorAddress) return;
    setBusyMode(mode);
    setItemError("");

    try {
      const masterKey = await getOrSignMasterKey(
        doctorAddress,
        signMessageAsync,
      );
      const privateKey = await loadRsaPrivateKey(
        doctorAddress,
        masterKey,
        onChainEncPrivKey,
      );
      if (!privateKey) {
        throw new Error(
          "Doctor private key could not be restored. Please re-enable encrypted access.",
        );
      }

      await writeContractAsync({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "getRecord",
        args: [id],
      });

      const [fetched, encryptedKeyBase64] = await Promise.all([
        publicClient.readContract({
          abi: MEDI_CHAIN_ABI,
          address: CONTRACT_ADDRESS,
          functionName: "records",
          args: [id],
        }),
        publicClient.readContract({
          abi: MEDI_CHAIN_ABI,
          address: CONTRACT_ADDRESS,
          functionName: "sharedEncryptedKeys",
          args: [id, doctorAddress],
        }),
      ]);

      const [cid, fileName, , expectedHash] = fetched;
      if (!encryptedKeyBase64) {
        throw new Error("No wrapped encryption key found for your wallet.");
      }

      const fileKey = await unwrapFileKeyWithRsa(
        encryptedKeyBase64,
        privateKey,
      );
      const encryptedBuffer = await fetchFromIPFS(cid);
      const decryptedBuffer = await decryptFile(encryptedBuffer, fileKey);

      const actualHash = await computeFileHash(decryptedBuffer);
      const hashVerified =
        actualHash.toLowerCase() === expectedHash.toLowerCase();
      if (!hashVerified) {
        throw new Error(
          "SHA-256 integrity check failed! File may have been tampered with.",
        );
      }
      setVerifiedHash(true);

      const mimeType = getMimeType(fileName);
      const blob = new Blob([decryptedBuffer], { type: mimeType });
      const url = URL.createObjectURL(blob);

      if (mode === "preview") {
        onPreview({ url, fileName, mimeType, hashVerified });
      } else {
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err: unknown) {
      console.error(err);
      setItemError(
        err instanceof Error ? err.message : "Failed to retrieve the record.",
      );
    } finally {
      setBusyMode("idle");
    }
  };

  return (
    <div className="bg-zinc-900/50 p-6 rounded-2xl border border-zinc-800 shadow-sm space-y-4 hover:shadow-md transition-all hover:bg-zinc-900/80 hover:border-zinc-700">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-cyan-900/20 border border-cyan-800/50 rounded-xl text-cyan-400">
            <FileText size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h4 className="text-lg font-bold text-zinc-100 leading-tight">
                Patient Record #{id.toString()}
              </h4>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 bg-cyan-950/50 border border-cyan-800/50 px-2.5 py-0.5 rounded-full">
                <Tag size={11} />
                {category}
              </span>
              {checkingPermission ? (
                <span className="text-xs text-zinc-500">
                  Checking access...
                </span>
              ) : hasPermission && isVerifiedDoctor ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 bg-emerald-950/50 border border-emerald-800/60 px-2.5 py-0.5 rounded-full">
                  <ShieldCheck size={12} /> Access Granted
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-400 bg-zinc-800 border border-zinc-700 px-2.5 py-0.5 rounded-full">
                  <Lock size={12} /> Access Not Granted
                </span>
              )}
              {verifiedHash && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 bg-emerald-950/40 border border-emerald-800/50 px-2.5 py-0.5 rounded-full">
                  SHA-256 Untampered
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-500 font-medium mt-1">
              <span>
                {canAccess
                  ? "Click Preview or Download to view this shared record"
                  : !isEncryptionReady
                    ? "Enable Encrypted Access above first"
                    : "Ask the patient to grant access to your verified wallet"}
              </span>
              {hasPermission && expiresAt !== undefined && expiresAt > 0n && (
                <span className="inline-flex items-center gap-1 text-xs text-amber-400">
                  <Clock size={12} />
                  Expires {new Date(Number(expiresAt) * 1000).toLocaleString()}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!canAccess || busyMode !== "idle" || checkingPermission}
            onClick={() => handleRetrieve("preview")}
            className="flex items-center justify-center gap-2 px-5 py-3 border border-zinc-700 hover:border-cyan-500/50 text-cyan-400 font-bold rounded-xl hover:bg-cyan-950/30 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-sm"
          >
            {busyMode === "preview" ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <Eye size={18} />
            )}
            {busyMode === "preview" ? "Decrypting..." : "Preview"}
          </button>

          <button
            type="button"
            disabled={!canAccess || busyMode !== "idle" || checkingPermission}
            onClick={() => handleRetrieve("download")}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-cyan-600 text-white font-bold rounded-xl hover:bg-cyan-500 disabled:bg-zinc-800 disabled:text-zinc-500 transition shadow-sm"
          >
            {busyMode === "download" ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <Download size={18} />
            )}
            {busyMode === "download" ? "Retrieving..." : "Decrypt & Download"}
          </button>
        </div>
      </div>

      {itemError && (
        <div className="bg-red-950/40 border border-red-800/60 rounded-lg p-3 flex items-start gap-2 text-red-400 text-xs">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span className="break-all">{itemError}</span>
        </div>
      )}
    </div>
  );
}
