"use client";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  FileText,
  KeyRound,
  Loader2,
  Tag,
  Upload,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  useAccount,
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
  encryptFile,
  generateFileKey,
  getOrSignMasterKey,
  wrapFileKeyWithMaster,
} from "@/lib/crypto";
import { uploadToIPFS } from "@/lib/ipfs";
import { useIsMounted } from "@/lib/useIsMounted";

export default function UploadPage() {
  const mounted = useIsMounted();
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<string>(RECORD_CATEGORIES[0]);
  const [status, setStatus] = useState<
    | "idle"
    | "authorizing"
    | "encrypting"
    | "uploading"
    | "signing"
    | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const { address, isConnected } = useAccount();
  const router = useRouter();
  const { signMessageAsync } = useSignMessage();
  const {
    writeContractAsync,
    data: hash,
    error: writeError,
    reset: resetWrite,
  } = useWriteContract();

  const { isSuccess: isConfirmed, error: receiptError } =
    useWaitForTransactionReceipt({
      hash,
    });

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !address) {
      setStatus("error");
      setErrorMessage("Please connect your wallet and select a file first.");
      return;
    }

    setErrorMessage("");
    resetWrite();

    try {
      setStatus("authorizing");
      const masterKey = await getOrSignMasterKey(address, signMessageAsync);

      setStatus("encrypting");
      const arrayBuffer = await file.arrayBuffer();
      const fileHash = await computeFileHash(arrayBuffer);
      const fileKey = await generateFileKey();
      const encryptedBuffer = await encryptFile(arrayBuffer, fileKey);
      const ownerEncryptedKey = await wrapFileKeyWithMaster(fileKey, masterKey);
      const encryptedBlob = new Blob([encryptedBuffer]);

      setStatus("uploading");
      const cid = await uploadToIPFS(encryptedBlob);

      setStatus("signing");
      await writeContractAsync({
        abi: MEDI_CHAIN_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "uploadRecord",
        args: [cid, file.name, category, fileHash, ownerEncryptedKey],
      });
    } catch (err: unknown) {
      console.error(err);
      setStatus("error");
      setErrorMessage(
        formatWeb3Error(err, "An error occurred during upload."),
      );
    }
  };

  const effectiveStatus = isConfirmed
    ? "success"
    : writeError || receiptError
      ? "error"
      : hash && !isConfirmed
        ? "confirming"
        : status;

  const effectiveError =
    errorMessage ||
    (writeError ? formatWeb3Error(writeError) : "") ||
    (receiptError ? formatWeb3Error(receiptError) : "");

  return (
    <div className="max-w-xl mx-auto py-8 space-y-6">
      <Link
        href="/patient"
        className="inline-flex items-center gap-2 text-sm font-medium text-zinc-400 hover:text-cyan-400 transition-colors"
      >
        <ArrowLeft size={16} />
        Back to Patient Portal
      </Link>

      <div className="bg-zinc-900/50 rounded-2xl shadow-sm border border-zinc-800 p-8 backdrop-blur-sm">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-cyan-900/30 rounded-lg flex items-center justify-center text-cyan-400 border border-cyan-900/50">
            <Upload size={24} />
          </div>
          <h2 className="text-2xl font-bold text-zinc-100">
            Upload Medical Record
          </h2>
        </div>
        <p className="text-xs text-zinc-400 mb-6 flex items-center gap-1.5">
          <KeyRound size={13} className="text-cyan-400" />
          Encrypted locally in your browser and integrity-verified on-chain
        </p>

        {mounted && !isConnected ? (
          <div className="p-8 text-center border border-zinc-800 rounded-xl bg-zinc-950/40 space-y-3">
            <div className="w-12 h-12 bg-zinc-900 rounded-full flex items-center justify-center mx-auto text-cyan-400 border border-zinc-800">
              <Wallet size={24} />
            </div>
            <h3 className="text-lg font-bold text-zinc-100">
              Wallet not connected
            </h3>
            <p className="text-sm text-zinc-400">
              Connect your Patient MetaMask account to encrypt and upload
              medical files.
            </p>
          </div>
        ) : effectiveStatus === "success" ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-500 mx-auto mb-4 border border-emerald-900/50">
              <CheckCircle size={32} />
            </div>
            <h3 className="text-xl font-bold text-zinc-100 mb-2">
              Upload Successful!
            </h3>
            <p className="text-zinc-400 mb-6">
              Your <span className="text-cyan-400 font-medium">{category}</span>{" "}
              has been encrypted, hashed (SHA-256), and stored on-chain.
            </p>
            <button
              type="button"
              onClick={() => router.push("/patient")}
              className="w-full bg-cyan-600 text-white py-3 rounded-xl font-bold hover:bg-cyan-500 transition shadow-sm"
            >
              Go to Dashboard
            </button>
          </div>
        ) : (
          <form onSubmit={handleUpload} className="space-y-6">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">
                <Tag size={12} />
                Record Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {RECORD_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      category === cat
                        ? "bg-cyan-950/60 border-cyan-500 text-cyan-300 shadow-sm"
                        : "bg-zinc-950/40 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-2 border-dashed border-zinc-800 bg-zinc-950/30 rounded-xl p-8 text-center hover:border-cyan-500 hover:bg-zinc-900/50 transition-all cursor-pointer relative group">
              <input
                type="file"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  if (status === "error") {
                    setStatus("idle");
                    setErrorMessage("");
                  }
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                required
              />
              <div className="space-y-3 relative z-0">
                <div className="w-12 h-12 bg-zinc-900 rounded-full flex items-center justify-center mx-auto text-zinc-500 group-hover:text-cyan-400 transition-colors shadow-sm ring-1 ring-white/5">
                  <FileText size={24} />
                </div>
                {file ? (
                  <div className="text-cyan-400 font-medium">{file.name}</div>
                ) : (
                  <>
                    <div className="text-zinc-200 font-medium">
                      Click to select or drag and drop
                    </div>
                    <div className="text-zinc-500 text-sm">
                      Any medical file (PDF, JPG, PNG)
                    </div>
                  </>
                )}
              </div>
            </div>

            {effectiveStatus !== "idle" && effectiveStatus !== "error" && (
              <div className="bg-cyan-900/20 border border-cyan-800/50 rounded-lg p-4 flex items-center gap-3 text-cyan-400 shadow-sm">
                <Loader2 className="animate-spin shrink-0" size={20} />
                <span className="font-medium text-sm">
                  {effectiveStatus === "authorizing" &&
                    "Sign MetaMask message to derive your Master Key..."}
                  {effectiveStatus === "encrypting" &&
                    "Hashing (SHA-256) & encrypting with AES-256-GCM..."}
                  {effectiveStatus === "uploading" && "Uploading ciphertext to IPFS..."}
                  {effectiveStatus === "signing" && "Confirm transaction in MetaMask..."}
                  {effectiveStatus === "confirming" && "Confirming on blockchain..."}
                </span>
              </div>
            )}

            {effectiveStatus === "error" && (
              <div className="bg-red-900/20 border border-red-900/50 rounded-lg p-4 flex items-start gap-3 text-red-400 shadow-sm">
                <AlertCircle size={20} className="shrink-0 mt-0.5" />
                <span className="text-sm font-medium break-all">
                  {effectiveError}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={
                !file ||
                !isConnected ||
                (effectiveStatus !== "idle" && effectiveStatus !== "error")
              }
              className={`w-full py-4 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2 shadow-sm ${
                !file ||
                !isConnected ||
                (effectiveStatus !== "idle" && effectiveStatus !== "error")
                  ? "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                  : "bg-cyan-600 hover:bg-cyan-500"
              }`}
            >
              {effectiveStatus === "idle" || effectiveStatus === "error" ? (
                <>
                  <Upload size={20} />
                  Securely Upload
                </>
              ) : (
                "Processing..."
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
