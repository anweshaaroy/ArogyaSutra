export const AROGYA_SUTRA_ABI = [
  {
    inputs: [],
    name: "WEI_PER_INR",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "_patient", type: "address" },
      { internalType: "string", name: "_disease", type: "string" },
      { internalType: "string", name: "_treatment", type: "string" },
      { internalType: "uint256", name: "_charges", type: "uint256" },
      { internalType: "string", name: "_ipfsCid", type: "string" },
    ],
    name: "addDiagnosis",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "_claimId", type: "uint256" }],
    name: "approveClaim",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "_policyId", type: "uint256" }],
    name: "buyPolicy",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "string", name: "_name", type: "string" },
      { internalType: "uint256", name: "_coverValue", type: "uint256" },
      { internalType: "uint256", name: "_yearlyPremium", type: "uint256" },
      { internalType: "uint256", name: "_periodYears", type: "uint256" },
    ],
    name: "createPolicy",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "", type: "address" },
      { internalType: "address", name: "", type: "address" },
    ],
    name: "doctorAccess",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "string", name: "", type: "string" }],
    name: "emailToAddress",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getAllInsurers",
    outputs: [
      {
        components: [
          { internalType: "address", name: "wallet", type: "address" },
          { internalType: "uint8", name: "designation", type: "uint8" },
          { internalType: "string", name: "name", type: "string" },
          { internalType: "string", name: "email", type: "string" },
          { internalType: "uint256", name: "age", type: "uint256" },
          { internalType: "bool", name: "exists", type: "bool" },
        ],
        internalType: "struct MediChain.User[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getAllDoctors",
    outputs: [
      {
        components: [
          { internalType: "address", name: "wallet", type: "address" },
          { internalType: "uint8", name: "designation", type: "uint8" },
          { internalType: "string", name: "name", type: "string" },
          { internalType: "string", name: "email", type: "string" },
          { internalType: "uint256", name: "age", type: "uint256" },
          { internalType: "bool", name: "exists", type: "bool" },
        ],
        internalType: "struct MediChain.User[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_doctor", type: "address" }],
    name: "getDoctorPatients",
    outputs: [
      {
        components: [
          { internalType: "address", name: "wallet", type: "address" },
          { internalType: "uint8", name: "designation", type: "uint8" },
          { internalType: "string", name: "name", type: "string" },
          { internalType: "string", name: "email", type: "string" },
          { internalType: "uint256", name: "age", type: "uint256" },
          { internalType: "bool", name: "exists", type: "bool" },
        ],
        internalType: "struct MediChain.User[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_insurer", type: "address" }],
    name: "getInsurerClaims",
    outputs: [
      {
        components: [
          { internalType: "uint256", name: "id", type: "uint256" },
          { internalType: "address", name: "patient", type: "address" },
          { internalType: "string", name: "patientEmail", type: "string" },
          { internalType: "address", name: "doctor", type: "address" },
          { internalType: "string", name: "doctorEmail", type: "string" },
          { internalType: "uint256", name: "policyId", type: "uint256" },
          { internalType: "string", name: "policyName", type: "string" },
          { internalType: "uint256", name: "amount", type: "uint256" },
          { internalType: "uint256", name: "txId", type: "uint256" },
          { internalType: "uint8", name: "status", type: "uint8" },
        ],
        internalType: "struct MediChain.Claim[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_insurer", type: "address" }],
    name: "getInsurerCustomers",
    outputs: [
      {
        components: [
          { internalType: "address", name: "wallet", type: "address" },
          { internalType: "uint8", name: "designation", type: "uint8" },
          { internalType: "string", name: "name", type: "string" },
          { internalType: "string", name: "email", type: "string" },
          { internalType: "uint256", name: "age", type: "uint256" },
          { internalType: "bool", name: "exists", type: "bool" },
        ],
        internalType: "struct MediChain.User[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_patient", type: "address" }],
    name: "getPatientDoctors",
    outputs: [
      {
        components: [
          { internalType: "address", name: "wallet", type: "address" },
          { internalType: "uint8", name: "designation", type: "uint8" },
          { internalType: "string", name: "name", type: "string" },
          { internalType: "string", name: "email", type: "string" },
          { internalType: "uint256", name: "age", type: "uint256" },
          { internalType: "bool", name: "exists", type: "bool" },
        ],
        internalType: "struct MediChain.User[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_patient", type: "address" }],
    name: "getPatientRecords",
    outputs: [
      {
        components: [
          { internalType: "uint256", name: "id", type: "uint256" },
          { internalType: "address", name: "doctor", type: "address" },
          { internalType: "string", name: "doctorEmail", type: "string" },
          { internalType: "string", name: "disease", type: "string" },
          { internalType: "string", name: "treatment", type: "string" },
          { internalType: "uint256", name: "charges", type: "uint256" },
          { internalType: "string", name: "ipfsCid", type: "string" },
          { internalType: "uint256", name: "timestamp", type: "uint256" },
        ],
        internalType: "struct MediChain.MedicalRecord[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_insurer", type: "address" }],
    name: "getPoliciesByInsurer",
    outputs: [
      {
        components: [
          { internalType: "uint256", name: "id", type: "uint256" },
          { internalType: "address", name: "insurer", type: "address" },
          { internalType: "string", name: "insurerName", type: "string" },
          { internalType: "string", name: "insurerEmail", type: "string" },
          { internalType: "string", name: "name", type: "string" },
          { internalType: "uint256", name: "coverValue", type: "uint256" },
          { internalType: "uint256", name: "yearlyPremium", type: "uint256" },
          { internalType: "uint256", name: "periodYears", type: "uint256" },
        ],
        internalType: "struct MediChain.Policy[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_user", type: "address" }],
    name: "getUserTransactions",
    outputs: [
      {
        components: [
          { internalType: "uint256", name: "id", type: "uint256" },
          { internalType: "address", name: "patient", type: "address" },
          { internalType: "string", name: "patientEmail", type: "string" },
          { internalType: "address", name: "doctor", type: "address" },
          { internalType: "string", name: "doctorEmail", type: "string" },
          { internalType: "uint256", name: "amount", type: "uint256" },
          { internalType: "uint8", name: "status", type: "uint8" },
        ],
        internalType: "struct MediChain.BillingTx[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "string", name: "_doctorEmail", type: "string" }],
    name: "grantAccessByEmail",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "patientPolicies",
    outputs: [
      { internalType: "uint256", name: "policyId", type: "uint256" },
      { internalType: "address", name: "insurer", type: "address" },
      { internalType: "string", name: "insurerName", type: "string" },
      { internalType: "string", name: "insurerEmail", type: "string" },
      { internalType: "string", name: "policyName", type: "string" },
      { internalType: "uint256", name: "periodYears", type: "uint256" },
      { internalType: "uint256", name: "remainingCover", type: "uint256" },
      { internalType: "uint256", name: "yearlyPremium", type: "uint256" },
      { internalType: "bool", name: "active", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "_txId", type: "uint256" }],
    name: "payBill",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint8", name: "_designation", type: "uint8" },
      { internalType: "string", name: "_name", type: "string" },
      { internalType: "string", name: "_email", type: "string" },
      { internalType: "uint256", name: "_age", type: "uint256" },
    ],
    name: "register",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "_claimId", type: "uint256" }],
    name: "rejectClaim",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_doctor", type: "address" }],
    name: "revokeAccess",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "users",
    outputs: [
      { internalType: "address", name: "wallet", type: "address" },
      { internalType: "uint8", name: "designation", type: "uint8" },
      { internalType: "string", name: "name", type: "string" },
      { internalType: "string", name: "email", type: "string" },
      { internalType: "uint256", name: "age", type: "uint256" },
      { internalType: "bool", name: "exists", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
] as const;

import { createConfig, http } from "wagmi";
import { hardhat, sepolia } from "wagmi/chains";

const targetChainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID || "31337");
export const ACTIVE_CHAIN = targetChainId === sepolia.id ? sepolia : hardhat;

export const config = createConfig({
  chains: [sepolia, hardhat],
  transports: {
    [sepolia.id]: http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || undefined),
    [hardhat.id]: http("http://127.0.0.1:8545"),
  },
});

export const CONTRACT_ADDRESS = process.env
  .NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`;

export const WEI_PER_INR = 10n ** 12n;

export function formatWeb3Error(
  err: unknown,
  fallback = "Transaction failed.",
): string {
  if (!err) return fallback;
  if (typeof err === "object" && err !== null) {
    const record = err as { shortMessage?: string; message?: string };
    const raw = record.shortMessage || record.message || fallback;
    if (
      raw.toLowerCase().includes("user rejected") ||
      raw.toLowerCase().includes("user denied")
    ) {
      return "Request cancelled in MetaMask.";
    }
    if (raw.toLowerCase().includes("nonce too high")) {
      return "MetaMask nonce is out of sync with Hardhat. Open MetaMask → Settings → Developer tools → Delete activity and nonce data, then try again.";
    }
    const reasonMatch =
      raw.match(/reverted with reason string ['"]([^'"]+)['"]/i) ||
      raw.match(/reverted with the following reason:\s*\n([^\n]+)/i);
    if (reasonMatch?.[1]) return reasonMatch[1].trim();
    const lines = raw
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines[0]?.endsWith(":") && lines[1]) {
      return `${lines[0]} ${lines[1]}`.slice(0, 180);
    }
    return (lines[0] || fallback).slice(0, 180);
  }
  return err instanceof Error ? err.message.slice(0, 180) : fallback;
}
