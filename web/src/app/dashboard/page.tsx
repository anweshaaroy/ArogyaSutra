"use client";

import {
  AlertCircle,
  CheckCircle,
  CreditCard,
  FileText,
  Loader2,
  Lock,
  Printer,
  QrCode,
  ShieldCheck,
  Square,
  Stethoscope,
  Users,
  Volume2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  useAccount,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import {
  CONTRACT_ADDRESS,
  AROGYA_SUTRA_ABI,
  WEI_PER_INR,
  formatWeb3Error,
} from "@/lib/contract";
import { encryptMedicalFile, openDecryptedMedicalFile } from "@/lib/crypto";
import { uploadToIPFS } from "@/lib/ipfs";
import { useIsMounted } from "@/lib/useIsMounted";

interface UserProfile {
  wallet: `0x${string}`;
  designation: number;
  name: string;
  email: string;
  age: bigint;
  exists: boolean;
}

const IPFS_GATEWAY =
  process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://gateway.pinata.cloud/ipfs/";

export default function DashboardPage() {
  const mounted = useIsMounted();
  const { address, isConnected } = useAccount();

  const {
    data: userData,
    isLoading: loadingUser,
    refetch: refetchUser,
  } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "users",
    args: address ? [address] : undefined,
    query: {
      enabled: Boolean(address),
    },
  });

  if (!mounted || loadingUser) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
        <Loader2 className="animate-spin" size={20} />
        <span>Loading dashboard...</span>
      </div>
    );
  }

  if (!isConnected || !address) {
    return (
      <div className="max-w-lg mx-auto bg-[#d9effc] border border-sky-200 rounded-xl p-8 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">
          Wallet Not Connected
        </h2>
        <p className="text-sm text-slate-600">
          Please connect your MetaMask wallet on the Login page.
        </p>
        <Link
          href="/login"
          className="inline-block bg-[#1b3b6f] text-white px-6 py-2 rounded-md text-sm font-semibold"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  if (!userData || !userData[5]) {
    return (
      <div className="max-w-lg mx-auto bg-[#d9effc] border border-sky-200 rounded-xl p-8 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">
          Account Not Registered
        </h2>
        <p className="text-sm text-slate-600">
          This wallet address is not registered yet. Please register as a
          Patient, Doctor, or Insurance Provider.
        </p>
        <Link
          href="/register"
          className="inline-block bg-[#1b3b6f] text-white px-6 py-2 rounded-md text-sm font-semibold"
        >
          Go to Register
        </Link>
      </div>
    );
  }

  const user: UserProfile = {
    wallet: userData[0],
    designation: Number(userData[1]),
    name: userData[2],
    email: userData[3],
    age: userData[4],
    exists: userData[5],
  };

  if (user.designation === 1) {
    return <PatientView user={user} onRefreshUser={() => void refetchUser()} />;
  }
  if (user.designation === 2) {
    return <DoctorView user={user} />;
  }
  return <InsurerView user={user} />;
}

/* ========================= SHARED COMPONENTS ========================= */

function TxBanner({
  isConfirmed,
  errorText,
}: {
  isConfirmed: boolean;
  errorText: string;
}) {
  return (
    <>
      {isConfirmed && (
        <div className="max-w-md mx-auto bg-white border border-slate-200 shadow-lg rounded-lg px-4 py-3 flex items-center gap-3 text-emerald-700">
          <CheckCircle size={18} className="text-emerald-500 shrink-0" />
          <div className="text-xs">
            <p className="font-bold">ConfirmedTransaction</p>
            <p className="text-slate-600">Transaction Confirmed!</p>
          </div>
        </div>
      )}
      {errorText && (
        <div className="bg-red-50 border border-red-300 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2 text-sm">
          <AlertCircle size={18} className="shrink-0" />
          <span>{errorText}</span>
        </div>
      )}
    </>
  );
}

function RecordsModal({
  patient,
  onClose,
}: {
  patient: { name: string; email: string; age: bigint; wallet: `0x${string}` };
  onClose: () => void;
}) {
  const { data: records, isLoading } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getPatientRecords",
    args: [patient.wallet],
  });
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [decryptingId, setDecryptingId] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleListen = (rec: {
    id: bigint;
    doctorEmail: string;
    disease: string;
    treatment: string;
    timestamp: bigint;
  }) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const recKey = rec.id.toString();
    window.speechSynthesis.cancel();
    if (speakingId === recKey) {
      setSpeakingId(null);
      return;
    }
    const dateText = new Date(Number(rec.timestamp) * 1000).toLocaleDateString();
    const utterance = new SpeechSynthesisUtterance(
      `Medical record from ${dateText}. Doctor: ${rec.doctorEmail}. Diagnosis: ${rec.disease}. Treatment: ${rec.treatment}.`,
    );
    utterance.rate = 0.92;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(recKey);
    window.speechSynthesis.speak(utterance);
  };

  const handleOpenPrescription = async (recId: string, ipfsCid: string) => {
    setFileError("");
    setDecryptingId(recId);
    try {
      await openDecryptedMedicalFile(
        `${IPFS_GATEWAY}${ipfsCid}`,
        patient.wallet,
      );
    } catch (err: unknown) {
      setFileError(
        err instanceof Error ? err.message : "Failed to decrypt report.",
      );
    } finally {
      setDecryptingId(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 print:static print:bg-white print:p-0 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl print:shadow-none print:max-w-full print:max-h-none w-full max-w-4xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-bold text-slate-800">Medical Records</h3>
            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-semibold">
              <Lock size={12} />
              AES-256 Encrypted
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="print:hidden text-slate-400 hover:text-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        <div className="text-[15px] text-slate-700 space-y-1.5">
          <p>
            <span className="font-semibold">Patient Name:</span>{" "}
            <span className="font-medium text-slate-900">{patient.name}</span>
          </p>
          <p>
            <span className="font-semibold">Patient Email:</span>{" "}
            <span className="font-medium text-slate-900">{patient.email}</span>
          </p>
          <p>
            <span className="font-semibold">Patient Age:</span>{" "}
            <span className="font-medium text-slate-900">
              {patient.age.toString()}
            </span>
          </p>
          <p className="font-mono text-sm text-slate-800 break-all">
            <span className="font-semibold font-sans text-slate-700 text-[15px]">
              Wallet ID:
            </span>{" "}
            {patient.wallet}
          </p>
        </div>

        {fileError && (
          <div className="bg-red-50 border border-red-300 text-red-700 px-3 py-2 rounded text-sm">
            {fileError}
          </div>
        )}

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5">Sr. No.</th>
                <th className="px-3 py-2.5">Doctor Email</th>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Disease</th>
                <th className="px-3 py-2.5">Treatment</th>
                <th className="px-3 py-2.5">Voice</th>
                <th className="px-3 py-2.5">Prescription</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-slate-500">
                    Loading records...
                  </td>
                </tr>
              ) : !records || records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-slate-500">
                    No medical records yet.
                  </td>
                </tr>
              ) : (
                records.map((rec, idx) => {
                  const recKey = rec.id.toString();
                  const isSpeaking = speakingId === recKey;
                  const isDecrypting = decryptingId === recKey;
                  return (
                    <tr key={recKey}>
                      <td className="px-3 py-2.5">{idx + 1}</td>
                      <td className="px-3 py-2.5">{rec.doctorEmail}</td>
                      <td className="px-3 py-2.5">
                        {new Date(Number(rec.timestamp) * 1000).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 font-medium">{rec.disease}</td>
                      <td className="px-3 py-2.5">{rec.treatment}</td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => handleListen(rec)}
                          className="inline-flex items-center gap-1 bg-sky-100 hover:bg-sky-200 text-[#1b3b6f] px-2.5 py-1 rounded text-xs font-semibold"
                        >
                          {isSpeaking ? <Square size={12} /> : <Volume2 size={14} />}
                          {isSpeaking ? "Stop" : "Listen"}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        {rec.ipfsCid ? (
                          <button
                            type="button"
                            disabled={isDecrypting}
                            onClick={() =>
                              handleOpenPrescription(recKey, rec.ipfsCid)
                            }
                            className="inline-flex items-center gap-1 bg-[#1b3b6f] hover:bg-[#152e57] disabled:bg-slate-400 text-white px-3 py-1 rounded text-xs font-semibold"
                          >
                            {isDecrypting ? "Decrypting..." : "View"}
                          </button>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="print:hidden flex justify-end gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-[#1b3b6f] hover:bg-[#152e57] text-white px-4 py-2 rounded-md text-xs font-semibold"
          >
            <Printer size={14} />
            Print Records
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-md text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function QrCardModal({
  user,
  onClose,
}: {
  user: UserProfile;
  onClose: () => void;
}) {
  const qrPayload = JSON.stringify({
    name: user.name,
    email: user.email,
    wallet: user.wallet,
  });
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrPayload)}`;

  return (
    <div className="fixed inset-0 bg-black/50 print:static print:bg-white print:p-0 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl print:shadow-none w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-lg font-bold text-slate-800">
            My ArogyaSutra Health QR Card
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="print:hidden text-slate-400 hover:text-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        <div className="bg-[#d9effc] border border-sky-200 rounded-xl p-5 text-center space-y-3">
          <div className="bg-white inline-block p-3 rounded-lg shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrUrl}
              alt="Patient Health QR Code"
              width={180}
              height={180}
              className="mx-auto"
            />
          </div>
          <div className="text-[15px] text-slate-800 space-y-1">
            <p className="font-bold text-lg">{user.name}</p>
            <p>{user.email}</p>
            <p>Age: {user.age.toString()}</p>
            <p className="font-mono text-sm text-slate-700 break-all pt-1">
              {user.wallet}
            </p>
          </div>
          <p className="text-sm text-slate-600">
            Show this QR card at any hospital for quick identification.
          </p>
        </div>

        <div className="print:hidden flex justify-end gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-[#1b3b6f] hover:bg-[#152e57] text-white px-4 py-2 rounded-md text-xs font-semibold"
          >
            <Printer size={14} />
            Print Card
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-md text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-5 flex items-center justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          {label}
        </p>
        <p className="text-2xl font-bold text-[#1b3b6f] mt-1">{value}</p>
      </div>
      <div className="bg-white/80 text-[#1b3b6f] p-3 rounded-lg border border-sky-200">
        {icon}
      </div>
    </div>
  );
}

/* ========================= PATIENT DASHBOARD ========================= */

function PatientView({
  user,
}: {
  user: UserProfile;
  onRefreshUser: () => void;
}) {
  const [doctorEmail, setDoctorEmail] = useState("");
  const [doctorSearch, setDoctorSearch] = useState("");
  const [selectedInsurer, setSelectedInsurer] = useState("");
  const [selectedPolicyId, setSelectedPolicyId] = useState("");
  const [showRecords, setShowRecords] = useState(false);
  const [showQrCard, setShowQrCard] = useState(false);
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

  const { data: authorizedDocs, refetch: refetchDocs } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getPatientDoctors",
    args: [user.wallet],
  });

  const { data: allDoctors } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getAllDoctors",
  });

  const { data: insurers } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getAllInsurers",
  });

  const { data: insurerPolicies } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getPoliciesByInsurer",
    args: selectedInsurer ? [selectedInsurer as `0x${string}`] : undefined,
    query: {
      enabled: Boolean(selectedInsurer),
    },
  });

  const { data: activePolicy, refetch: refetchPolicy } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "patientPolicies",
    args: [user.wallet],
  });

  const { data: txs, refetch: refetchTxs } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getUserTransactions",
    args: [user.wallet],
  });

  const { data: insurerClaims, refetch: refetchPatientClaims } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getInsurerClaims",
    args:
      activePolicy && activePolicy[8]
        ? [activePolicy[1] as `0x${string}`]
        : undefined,
    query: {
      enabled: Boolean(activePolicy && activePolicy[8]),
    },
  });

  useEffect(() => {
    if (isConfirmed) {
      void refetchDocs();
      void refetchPolicy();
      void refetchTxs();
      void refetchPatientClaims();
    }
  }, [
    isConfirmed,
    refetchDocs,
    refetchPolicy,
    refetchTxs,
    refetchPatientClaims,
  ]);

  const selectedPolicyObj = insurerPolicies?.find(
    (p) => p.id.toString() === selectedPolicyId,
  );

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorEmail.trim()) return;
    setErrorMsg("");
    try {
      await writeContractAsync({
        abi: AROGYA_SUTRA_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "grantAccessByEmail",
        args: [doctorEmail.trim()],
      });
      setDoctorEmail("");
    } catch (err: unknown) {
      setErrorMsg(formatWeb3Error(err));
    }
  };

  const handleRevoke = async (docWallet: `0x${string}`) => {
    setErrorMsg("");
    try {
      await writeContractAsync({
        abi: AROGYA_SUTRA_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "revokeAccess",
        args: [docWallet],
      });
    } catch (err: unknown) {
      setErrorMsg(formatWeb3Error(err));
    }
  };

  const handleBuyPolicy = async () => {
    if (!selectedPolicyObj) return;
    setErrorMsg("");
    try {
      await writeContractAsync({
        abi: AROGYA_SUTRA_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "buyPolicy",
        args: [selectedPolicyObj.id],
        value: selectedPolicyObj.yearlyPremium * WEI_PER_INR,
      });
    } catch (err: unknown) {
      setErrorMsg(formatWeb3Error(err));
    }
  };

  const handlePayBill = async (txId: bigint, amountInr: bigint) => {
    setErrorMsg("");
    try {
      await writeContractAsync({
        abi: AROGYA_SUTRA_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "payBill",
        args: [txId],
        value: amountInr * WEI_PER_INR,
      });
    } catch (err: unknown) {
      setErrorMsg(formatWeb3Error(err));
    }
  };

  const busy = isSigning || isConfirming;
  const displayError =
    errorMsg ||
    (writeError ? formatWeb3Error(writeError) : "") ||
    (receiptError ? formatWeb3Error(receiptError) : "");

  const uniqueAuthorizedDocs = Array.from(
    new Map(
      (authorizedDocs || []).map((d) => [d.wallet.toLowerCase(), d]),
    ).values(),
  );
  const claimByTxId = new Map(
    (insurerClaims || [])
      .filter((cl) => cl.patient.toLowerCase() === user.wallet.toLowerCase())
      .map((cl) => [cl.txId.toString(), cl]),
  );

  return (
    <div className="space-y-6">
      <div className={showRecords || showQrCard ? "space-y-6 print:hidden" : "space-y-6"}>
      <TxBanner isConfirmed={isConfirmed} errorText={displayError} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Authorized Doctors"
          value={uniqueAuthorizedDocs.length.toString()}
          icon={<Stethoscope size={22} />}
        />
        <StatCard
          label="Remaining Cover"
          value={
            activePolicy && activePolicy[8]
              ? `₹${Number(activePolicy[6]).toLocaleString("en-IN")}`
              : "No Active Policy"
          }
          icon={<ShieldCheck size={22} />}
        />
        <StatCard
          label="Total Bills"
          value={(txs?.length || 0).toString()}
          icon={<CreditCard size={22} />}
        />
      </div>

      {/* Patient Profile */}
      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-2.5">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Users size={20} className="text-[#1b3b6f]" />
          Patient&apos;s Profile
        </h2>
        <div className="text-[15px] text-slate-700 space-y-1.5">
          <p>
            <span className="font-semibold text-slate-600">Name:</span>{" "}
            <span className="font-bold text-slate-900">{user.name}</span>
          </p>
          <p>
            <span className="font-semibold text-slate-600">Email:</span>{" "}
            <span className="font-bold text-slate-900">{user.email}</span>
          </p>
          <p>
            <span className="font-semibold text-slate-600">Age:</span>{" "}
            <span className="font-bold text-slate-900">
              {user.age.toString()}
            </span>
          </p>
          <p className="font-mono text-sm font-bold text-slate-900 break-all">
            <span className="font-semibold font-sans text-[15px] text-slate-600">
              Wallet ID:
            </span>{" "}
            {user.wallet}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <span className="font-semibold">Your records are stored here:</span>
            <button
              type="button"
              onClick={() => setShowRecords(true)}
              className="bg-[#1b3b6f] hover:bg-[#152e57] text-white px-4 py-1.5 rounded-md text-sm font-semibold"
            >
              View Records
            </button>
            <button
              type="button"
              onClick={() => setShowQrCard(true)}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-sky-50 border border-[#1b3b6f] text-[#1b3b6f] px-4 py-1.5 rounded-md text-sm font-semibold"
            >
              <QrCode size={15} />
              My Health QR Card
            </button>
          </div>
        </div>
      </div>

      {/* Share Medical Record with Doctor */}
      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-5">
        <h3 className="text-lg font-bold text-slate-800">
          Share Your Medical Record with Doctor
        </h3>
        <form onSubmit={handleShare} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Search Doctor
              </label>
              <input
                type="text"
                placeholder="Search by doctor name or email (e.g. Kabir)..."
                value={doctorSearch}
                onChange={(e) => setDoctorSearch(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#1b3b6f]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Select Doctor
              </label>
              <select
                value={doctorEmail}
                onChange={(e) => setDoctorEmail(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#1b3b6f]"
              >
                <option value="">Choose a Doctor</option>
                {(allDoctors || [])
                  .filter((doc) => {
                    const alreadyAuthorized = (authorizedDocs || []).some(
                      (auth) =>
                        auth.wallet.toLowerCase() === doc.wallet.toLowerCase(),
                    );
                    if (alreadyAuthorized) return false;
                    const q = doctorSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      doc.name.toLowerCase().includes(q) ||
                      doc.email.toLowerCase().includes(q)
                    );
                  })
                  .map((doc) => (
                    <option key={doc.wallet} value={doc.email}>
                      {doc.name} ({doc.email})
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Or Enter Doctor&apos;s Email
            </label>
            <input
              type="email"
              placeholder="Enter doctor's email"
              value={doctorEmail}
              onChange={(e) => setDoctorEmail(e.target.value)}
              required
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#1b3b6f]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="bg-[#1b3b6f] hover:bg-[#152e57] disabled:bg-slate-400 text-white px-5 py-2 rounded-md text-xs font-semibold"
          >
            Submit
          </button>
        </form>

        <div className="space-y-2">
          <h4 className="text-sm font-bold text-slate-800">
            List of Doctors You Have Given Access To
          </h4>
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2">Sr. No.</th>
                  <th className="px-4 py-2">Doctor Name</th>
                  <th className="px-4 py-2">Doctor Email</th>
                  <th className="px-4 py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!authorizedDocs || authorizedDocs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-3 text-center text-slate-500">
                      No doctors authorized yet.
                    </td>
                  </tr>
                ) : (
                  Array.from(
                    new Map(
                      authorizedDocs.map((d) => [d.wallet.toLowerCase(), d]),
                    ).values(),
                  ).map((doc, idx) => (
                    <tr key={doc.wallet}>
                      <td className="px-4 py-2.5">{idx + 1}</td>
                      <td className="px-4 py-2.5">{doc.name}</td>
                      <td className="px-4 py-2.5">{doc.email}</td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRevoke(doc.wallet)}
                          className="bg-red-600 hover:bg-red-700 disabled:bg-slate-400 text-white px-3 py-1 rounded text-xs font-semibold"
                        >
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Buy Insurance Policy OR Policy Details */}
      {activePolicy && activePolicy[8] ? (
        <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-2">
          <h3 className="text-lg font-bold text-slate-800">
            Insurance Policy Details
          </h3>
          <div className="text-sm text-slate-700 space-y-1">
            <p>
              <span className="font-semibold">Insurance Provider Name:</span>{" "}
              {activePolicy[2]}
            </p>
            <p>
              <span className="font-semibold">Email address:</span>{" "}
              {activePolicy[3]}
            </p>
            <p>
              <span className="font-semibold">Insurance Policy Name:</span>{" "}
              {activePolicy[4]}
            </p>
            <p>
              <span className="font-semibold">Insurance Duration:</span>{" "}
              {activePolicy[5].toString()} Year
            </p>
            <p>
              <span className="font-semibold">Remaining Cover Value:</span> ₹
              {Number(activePolicy[6]).toLocaleString("en-IN")}
            </p>
            <p>
              <span className="font-semibold">Premium:</span> ₹
              {Number(activePolicy[7]).toLocaleString("en-IN")}/year
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-4">
          <h3 className="text-lg font-bold text-slate-800">
            Buy Insurance Policy
          </h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Select Insurance Provider
              </label>
              <select
                value={selectedInsurer}
                onChange={(e) => {
                  setSelectedInsurer(e.target.value);
                  setSelectedPolicyId("");
                }}
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm outline-none"
              >
                <option value="">Choose</option>
                {insurers?.map((ins) => (
                  <option key={ins.wallet} value={ins.wallet}>
                    {ins.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Select Insurance Policy
              </label>
              <select
                value={selectedPolicyId}
                onChange={(e) => setSelectedPolicyId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm outline-none"
              >
                <option value="">Choose</option>
                {insurerPolicies?.map((pol) => (
                  <option key={pol.id.toString()} value={pol.id.toString()}>
                    {pol.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedPolicyObj && (
              <div className="text-sm text-slate-700 space-y-1 pt-1">
                <p>Policy Name: {selectedPolicyObj.name}</p>
                <p>Duration: {selectedPolicyObj.periodYears.toString()} Year</p>
                <p>
                  Cover Value: ₹
                  {Number(selectedPolicyObj.coverValue).toLocaleString("en-IN")}
                </p>
                <p>
                  Premium: ₹
                  {Number(selectedPolicyObj.yearlyPremium).toLocaleString(
                    "en-IN",
                  )}
                  /year
                </p>
              </div>
            )}

            <button
              type="button"
              disabled={!selectedPolicyObj || busy}
              onClick={handleBuyPolicy}
              className="bg-[#1b3b6f] hover:bg-[#152e57] disabled:bg-slate-400 text-white px-5 py-2 rounded-md text-xs font-semibold"
            >
              Buy Policy
            </button>
          </div>
        </div>
      )}

      {/* List of Transactions */}
      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-3">
        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <CreditCard size={18} className="text-[#1b3b6f]" />
          List of Transactions
        </h3>
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Sr. No.</th>
                <th className="px-4 py-2.5">Doctor Email</th>
                <th className="px-4 py-2.5">Amount</th>
                <th className="px-4 py-2.5">Insurance Claim</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!txs || txs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-4 text-center text-slate-500">
                    No transactions yet.
                  </td>
                </tr>
              ) : (
                txs.map((t, idx) => {
                  const claim = claimByTxId.get(t.id.toString());
                  return (
                    <tr key={t.id.toString()} className="hover:bg-sky-50/60">
                      <td className="px-4 py-2.5">{idx + 1}</td>
                      <td className="px-4 py-2.5">{t.doctorEmail}</td>
                      <td className="px-4 py-2.5 font-medium">
                        ₹{Number(t.amount).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-2.5">
                        {!claim ? (
                          <span className="text-slate-400 text-xs">Self-Pay</span>
                        ) : Number(claim.status) === 1 ? (
                          <span className="bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                            Approved
                          </span>
                        ) : Number(claim.status) === 2 ? (
                          <span className="bg-red-100 text-red-700 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                            Rejected
                          </span>
                        ) : (
                          <span className="bg-sky-100 text-[#1b3b6f] px-2.5 py-0.5 rounded-full text-xs font-semibold">
                            Claim Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {Number(t.status) === 1 ? (
                          <span className="bg-emerald-500 text-white px-2.5 py-0.5 rounded-full text-xs font-semibold">
                            Settled
                          </span>
                        ) : (
                          <span className="bg-amber-400 text-slate-900 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {Number(t.status) === 0 ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handlePayBill(t.id, t.amount)}
                            className="bg-[#1b3b6f] hover:bg-[#152e57] disabled:bg-slate-400 text-white px-3 py-1 rounded text-xs font-semibold"
                          >
                            Pay
                          </button>
                        ) : (
                          <span className="text-slate-400">Paid</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>

      {showRecords && (
        <RecordsModal patient={user} onClose={() => setShowRecords(false)} />
      )}
      {showQrCard && (
        <QrCardModal user={user} onClose={() => setShowQrCard(false)} />
      )}
    </div>
  );
}

/* ========================= DOCTOR DASHBOARD ========================= */

function DoctorView({ user }: { user: UserProfile }) {
  const [diagnosingPatient, setDiagnosingPatient] = useState<{
    wallet: `0x${string}`;
    name: string;
    email: string;
    age: bigint;
  } | null>(null);
  const [viewingPatient, setViewingPatient] = useState<{
    wallet: `0x${string}`;
    name: string;
    email: string;
    age: bigint;
  } | null>(null);

  const [disease, setDisease] = useState("");
  const [treatment, setTreatment] = useState("");
  const [charges, setCharges] = useState("");
  const [rxFile, setRxFile] = useState<File | null>(null);
  const [uploadingRx, setUploadingRx] = useState(false);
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

  const { data: patients, refetch: refetchPatients } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getDoctorPatients",
    args: [user.wallet],
  });

  const { data: txs, refetch: refetchTxs } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getUserTransactions",
    args: [user.wallet],
  });

  useEffect(() => {
    if (isConfirmed) {
      void refetchPatients();
      void refetchTxs();
    }
  }, [isConfirmed, refetchPatients, refetchTxs]);

  const handleSubmitDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diagnosingPatient) return;
    setErrorMsg("");
    setUploadingRx(true);
    try {
      let cid = "";
      if (rxFile) {
        const encryptedFile = await encryptMedicalFile(
          rxFile,
          diagnosingPatient.wallet,
        );
        cid = await uploadToIPFS(encryptedFile);
      }
      await writeContractAsync({
        abi: AROGYA_SUTRA_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "addDiagnosis",
        args: [
          diagnosingPatient.wallet,
          disease.trim(),
          treatment.trim(),
          BigInt(charges || "0"),
          cid,
        ],
      });
      setDiagnosingPatient(null);
      setDisease("");
      setTreatment("");
      setCharges("");
      setRxFile(null);
    } catch (err: unknown) {
      setErrorMsg(formatWeb3Error(err));
    } finally {
      setUploadingRx(false);
    }
  };

  const busy = isSigning || isConfirming || uploadingRx;
  const displayError =
    errorMsg ||
    (writeError ? formatWeb3Error(writeError) : "") ||
    (receiptError ? formatWeb3Error(receiptError) : "");

  const totalBilledInr = (txs || []).reduce(
    (sum, t) => sum + Number(t.amount),
    0,
  );

  return (
    <div className="space-y-6">
      <div className={viewingPatient ? "space-y-6 print:hidden" : "space-y-6"}>
      <TxBanner isConfirmed={isConfirmed} errorText={displayError} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="My Patients"
          value={(patients?.length || 0).toString()}
          icon={<Users size={22} />}
        />
        <StatCard
          label="Total Consultations"
          value={(txs?.length || 0).toString()}
          icon={<Stethoscope size={22} />}
        />
        <StatCard
          label="Total Billed"
          value={`₹${totalBilledInr.toLocaleString("en-IN")}`}
          icon={<CreditCard size={22} />}
        />
      </div>

      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-2.5">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Stethoscope size={20} className="text-[#1b3b6f]" />
          Doctor&apos;s Profile
        </h2>
        <div className="text-[15px] text-slate-700 space-y-1.5">
          <p>
            <span className="font-semibold text-slate-600">Name:</span>{" "}
            <span className="font-bold text-slate-900">{user.name}</span>
          </p>
          <p>
            <span className="font-semibold text-slate-600">Email:</span>{" "}
            <span className="font-bold text-slate-900">{user.email}</span>
          </p>
          <p className="font-mono text-sm font-bold text-slate-900 break-all">
            <span className="font-semibold font-sans text-[15px] text-slate-600">
              Address:
            </span>{" "}
            {user.wallet}
          </p>
        </div>
      </div>

      {/* List of Patient's Medical Records */}
      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-3">
        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <FileText size={18} className="text-[#1b3b6f]" />
          List of Patient&apos;s Medical Records
        </h3>
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Sr. No.</th>
                <th className="px-4 py-2.5">Patient Name</th>
                <th className="px-4 py-2.5">Patient Email</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Records</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!patients || patients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-4 text-center text-slate-500">
                    No patients have shared access with you yet.
                  </td>
                </tr>
              ) : (
                patients.map((pat, idx) => (
                  <tr key={pat.wallet} className="hover:bg-sky-50/60">
                    <td className="px-4 py-2.5">{idx + 1}</td>
                    <td className="px-4 py-2.5">{pat.name}</td>
                    <td className="px-4 py-2.5">{pat.email}</td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setDiagnosingPatient({
                            wallet: pat.wallet,
                            name: pat.name,
                            email: pat.email,
                            age: pat.age,
                          })
                        }
                        className="bg-[#1b3b6f] hover:bg-[#152e57] text-white px-3 py-1 rounded text-xs font-semibold"
                      >
                        Diagnose
                      </button>
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setViewingPatient({
                            wallet: pat.wallet,
                            name: pat.name,
                            email: pat.email,
                            age: pat.age,
                          })
                        }
                        className="bg-[#1b3b6f] hover:bg-[#152e57] text-white px-3 py-1 rounded text-xs font-semibold"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* List of Transactions */}
      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-3">
        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <CreditCard size={18} className="text-[#1b3b6f]" />
          List of Transactions
        </h3>
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2">Sr. No.</th>
                <th className="px-4 py-2">Sender Email</th>
                <th className="px-4 py-2">Amount</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!txs || txs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-3 text-center text-slate-500">
                    No transactions yet.
                  </td>
                </tr>
              ) : (
                txs.map((t, idx) => (
                  <tr key={t.id.toString()}>
                    <td className="px-4 py-2.5">{idx + 1}</td>
                    <td className="px-4 py-2.5">{t.patientEmail}</td>
                    <td className="px-4 py-2.5">{t.amount.toString()}</td>
                    <td className="px-4 py-2.5">
                      {Number(t.status) === 1 ? (
                        <span className="bg-emerald-500 text-white px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                          Settled
                        </span>
                      ) : (
                        <span className="bg-amber-400 text-slate-900 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>

      {/* Diagnose Modal */}
      {diagnosingPatient && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSubmitDiagnosis}
            className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-800">
                Enter diagnosis for: {diagnosingPatient.name}
              </h3>
              <button
                type="button"
                onClick={() => setDiagnosingPatient(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Disease:
                </label>
                <input
                  type="text"
                  placeholder="Enter disease"
                  value={disease}
                  onChange={(e) => setDisease(e.target.value)}
                  required
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Treatment:
                </label>
                <input
                  type="text"
                  placeholder="Enter the treatment in details"
                  value={treatment}
                  onChange={(e) => setTreatment(e.target.value)}
                  required
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Medical Charges:
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="Enter medical charges incurred"
                  value={charges}
                  onChange={(e) => setCharges(e.target.value)}
                  required
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Upload Prescription
                </label>
                <input
                  type="file"
                  onChange={(e) => setRxFile(e.target.files?.[0] || null)}
                  className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDiagnosingPatient(null)}
                className="bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-md text-xs font-semibold"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={busy}
                className="bg-[#1b3b6f] hover:bg-[#152e57] disabled:bg-slate-400 text-white px-4 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
              >
                {busy && <Loader2 size={14} className="animate-spin" />}
                {uploadingRx ? "Uploading..." : "Submit Diagnosis"}
              </button>
            </div>
          </form>
        </div>
      )}

      {viewingPatient && (
        <RecordsModal
          patient={viewingPatient}
          onClose={() => setViewingPatient(null)}
        />
      )}
    </div>
  );
}

/* ========================= INSURER DASHBOARD ========================= */

function InsurerView({ user }: { user: UserProfile }) {
  const [policyName, setPolicyName] = useState("");
  const [coverValue, setCoverValue] = useState("");
  const [yearlyPremium, setYearlyPremium] = useState("");
  const [periodYears, setPeriodYears] = useState("");
  const [viewingCustomer, setViewingCustomer] = useState<{
    wallet: `0x${string}`;
    name: string;
    email: string;
    age: bigint;
  } | null>(null);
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

  const { data: policies, refetch: refetchPolicies } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getPoliciesByInsurer",
    args: [user.wallet],
  });

  const { data: customers, refetch: refetchCustomers } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getInsurerCustomers",
    args: [user.wallet],
  });

  const { data: claims, refetch: refetchClaims } = useReadContract({
    abi: AROGYA_SUTRA_ABI,
    address: CONTRACT_ADDRESS,
    functionName: "getInsurerClaims",
    args: [user.wallet],
  });

  useEffect(() => {
    if (isConfirmed) {
      void refetchPolicies();
      void refetchCustomers();
      void refetchClaims();
    }
  }, [isConfirmed, refetchPolicies, refetchCustomers, refetchClaims]);

  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    try {
      await writeContractAsync({
        abi: AROGYA_SUTRA_ABI,
        address: CONTRACT_ADDRESS,
        functionName: "createPolicy",
        args: [
          policyName.trim(),
          BigInt(coverValue || "0"),
          BigInt(yearlyPremium || "0"),
          BigInt(periodYears || "1"),
        ],
      });
      setPolicyName("");
      setCoverValue("");
      setYearlyPremium("");
      setPeriodYears("");
    } catch (err: unknown) {
      setErrorMsg(formatWeb3Error(err));
    }
  };

  const handleClaimAction = async (
    claimId: bigint,
    amountInr: bigint,
    action: "approve" | "reject",
  ) => {
    setErrorMsg("");
    try {
      if (action === "approve") {
        await writeContractAsync({
          abi: AROGYA_SUTRA_ABI,
          address: CONTRACT_ADDRESS,
          functionName: "approveClaim",
          args: [claimId],
          value: amountInr * WEI_PER_INR,
        });
      } else {
        await writeContractAsync({
          abi: AROGYA_SUTRA_ABI,
          address: CONTRACT_ADDRESS,
          functionName: "rejectClaim",
          args: [claimId],
        });
      }
    } catch (err: unknown) {
      setErrorMsg(formatWeb3Error(err));
    }
  };

  const busy = isSigning || isConfirming;
  const displayError =
    errorMsg ||
    (writeError ? formatWeb3Error(writeError) : "") ||
    (receiptError ? formatWeb3Error(receiptError) : "");

  const pendingClaimsCount = (claims || []).filter(
    (cl) => Number(cl.status) === 0,
  ).length;

  return (
    <div className="space-y-6">
      <div className={viewingCustomer ? "space-y-6 print:hidden" : "space-y-6"}>
      <TxBanner isConfirmed={isConfirmed} errorText={displayError} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Active Policies"
          value={(policies?.length || 0).toString()}
          icon={<ShieldCheck size={22} />}
        />
        <StatCard
          label="Insured Customers"
          value={(customers?.length || 0).toString()}
          icon={<Users size={22} />}
        />
        <StatCard
          label="Pending Claims"
          value={pendingClaimsCount.toString()}
          icon={<FileText size={22} />}
        />
      </div>

      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-2.5">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <ShieldCheck size={20} className="text-[#1b3b6f]" />
          Insurer&apos;s Profile
        </h2>
        <div className="text-[15px] text-slate-700 space-y-1.5">
          <p>
            <span className="font-semibold text-slate-600">Name:</span>{" "}
            <span className="font-bold text-slate-900">{user.name}</span>
          </p>
          <p>
            <span className="font-semibold text-slate-600">Email:</span>{" "}
            <span className="font-bold text-slate-900">{user.email}</span>
          </p>
          <p className="font-mono text-sm font-bold text-slate-900 break-all">
            <span className="font-semibold font-sans text-[15px] text-slate-600">
              Address:
            </span>{" "}
            {user.wallet}
          </p>
        </div>
      </div>

      {/* Create New Insurance Policy */}
      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-4">
        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <ShieldCheck size={18} className="text-[#1b3b6f]" />
          Create New Insurance Policy
        </h3>
        <form onSubmit={handleCreatePolicy} className="space-y-3 text-sm">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Policy Name
            </label>
            <input
              type="text"
              placeholder="Enter policy name"
              value={policyName}
              onChange={(e) => setPolicyName(e.target.value)}
              required
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm outline-none"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Cover Value in INR
            </label>
            <input
              type="number"
              min="1"
              placeholder="Enter the cover value in INR"
              value={coverValue}
              onChange={(e) => setCoverValue(e.target.value)}
              required
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm outline-none"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Yearly Premium in INR
            </label>
            <input
              type="number"
              min="1"
              placeholder="Enter the annual premium in INR"
              value={yearlyPremium}
              onChange={(e) => setYearlyPremium(e.target.value)}
              required
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm outline-none"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Policy Period (in years)
            </label>
            <input
              type="number"
              min="1"
              placeholder="Enter policy duration"
              value={periodYears}
              onChange={(e) => setPeriodYears(e.target.value)}
              required
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="bg-[#1b3b6f] hover:bg-[#152e57] disabled:bg-slate-400 text-white px-5 py-2 rounded-md text-xs font-semibold"
          >
            Create Policy
          </button>
        </form>
      </div>

      {/* List of Policies */}
      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-3">
        <h3 className="text-lg font-bold text-slate-800">List of Policies</h3>
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2">Sr. No.</th>
                <th className="px-4 py-2">Policy Name</th>
                <th className="px-4 py-2">Policy Cover</th>
                <th className="px-4 py-2">Policy Premium</th>
                <th className="px-4 py-2">Policy Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!policies || policies.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-3 text-center text-slate-500">
                    No policies created yet.
                  </td>
                </tr>
              ) : (
                policies.map((p, idx) => (
                  <tr key={p.id.toString()}>
                    <td className="px-4 py-2.5">{idx + 1}</td>
                    <td className="px-4 py-2.5">{p.name}</td>
                    <td className="px-4 py-2.5">INR {p.coverValue.toString()}</td>
                    <td className="px-4 py-2.5">
                      INR {p.yearlyPremium.toString()}/year
                    </td>
                    <td className="px-4 py-2.5">
                      {p.periodYears.toString()} Years
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* List of Customers */}
      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-3">
        <h3 className="text-lg font-bold text-slate-800">List of Customers</h3>
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2">Sr. No.</th>
                <th className="px-4 py-2">Customer Name</th>
                <th className="px-4 py-2">Customer Email</th>
                <th className="px-4 py-2">Records</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!customers || customers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-3 text-center text-slate-500">
                    No customers yet.
                  </td>
                </tr>
              ) : (
                customers.map((c, idx) => (
                  <tr key={c.wallet}>
                    <td className="px-4 py-2.5">{idx + 1}</td>
                    <td className="px-4 py-2.5">{c.name}</td>
                    <td className="px-4 py-2.5">{c.email}</td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setViewingCustomer({
                            wallet: c.wallet,
                            name: c.name,
                            email: c.email,
                            age: c.age,
                          })
                        }
                        className="bg-[#1b3b6f] hover:bg-[#152e57] text-white px-3 py-1 rounded text-xs font-semibold"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* List of Claims */}
      <div className="bg-[#d9effc] border border-sky-200 rounded-xl shadow-sm p-6 space-y-3">
        <h3 className="text-lg font-bold text-slate-800">List of Claims</h3>
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2">Sr. No.</th>
                <th className="px-4 py-2">Patient Email</th>
                <th className="px-4 py-2">Doctor Email</th>
                <th className="px-4 py-2">Policy Name</th>
                <th className="px-4 py-2">Claim Value</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!claims || claims.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-3 text-center text-slate-500">
                    No claims submitted yet.
                  </td>
                </tr>
              ) : (
                claims.map((cl, idx) => (
                  <tr key={cl.id.toString()}>
                    <td className="px-4 py-2.5">{idx + 1}</td>
                    <td className="px-4 py-2.5">{cl.patientEmail}</td>
                    <td className="px-4 py-2.5">{cl.doctorEmail}</td>
                    <td className="px-4 py-2.5">{cl.policyName}</td>
                    <td className="px-4 py-2.5">INR {cl.amount.toString()}</td>
                    <td className="px-4 py-2.5">
                      {Number(cl.status) === 1 ? (
                        <span className="bg-emerald-500 text-white px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                          Approved
                        </span>
                      ) : Number(cl.status) === 2 ? (
                        <span className="bg-red-500 text-white px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                          Rejected
                        </span>
                      ) : (
                        <span className="bg-amber-400 text-slate-900 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {Number(cl.status) === 0 ? (
                        <select
                          defaultValue=""
                          disabled={busy}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "approve" || val === "reject") {
                              void handleClaimAction(cl.id, cl.amount, val);
                            }
                          }}
                          className="bg-[#1b3b6f] text-white px-2.5 py-1 rounded text-xs font-semibold outline-none"
                        >
                          <option value="" disabled>
                            Action
                          </option>
                          <option value="approve">Approve</option>
                          <option value="reject">Reject</option>
                        </select>
                      ) : (
                        <span className="text-slate-400">Processed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>

      {viewingCustomer && (
        <RecordsModal
          patient={viewingCustomer}
          onClose={() => setViewingCustomer(null)}
        />
      )}
    </div>
  );
}
