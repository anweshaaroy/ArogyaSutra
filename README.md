<div align="center">

# 🏥 ArogyaSutra
### Decentralized Medical Records &amp; Health Insurance Platform

[![ArogyaSutra CI](https://github.com/anweshaaroy/ArogyaSutra/actions/workflows/ci.yml/badge.svg)](https://github.com/anweshaaroy/ArogyaSutra/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-f7df1e?logo=ethereum&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)
![IPFS](https://img.shields.io/badge/Storage-Pinata%20IPFS-65c2cb)
![Web Crypto](https://img.shields.io/badge/Crypto-AES--256--GCM%20%2B%20ECDSA-10b981)

**Patient-owned medical records. AES-256 encrypted IPFS storage. Automated on-chain insurance claims.**

[Problem Statement](#-problem-statement) • [Architecture](#-system-architecture) • [Key Features](#-key-features) • [Cryptography](#-cryptography--security-model) • [Project Structure](#-project-structure) • [Smart Contract](#-smart-contract-overview) • [Local Setup](#-setup--running-locally) • [Future Prospects](#-future-prospects)

</div>

---

## ℹ️ Problem Statement

Traditional healthcare systems suffer from three major challenges:
1. **Fragmented Centralized Records:** Patient medical history is locked inside isolated hospital databases, making transfers across clinics slow and error-prone.
2. **Privacy &amp; Data Breach Risks:** Patients have little visibility or control over who accesses their sensitive diagnostic reports and prescriptions.
3. **Slow, Paper-Heavy Insurance Claims:** Verifying medical bills between hospitals and insurance companies often takes weeks of manual paperwork.

**ArogyaSutra** solves this by placing **access control and insurance settlement on Ethereum**, while storing **AES-256-GCM encrypted medical reports on IPFS** — returning full ownership to the patient.

---

## 🏗 System Architecture

```mermaid
flowchart LR
    P["Patient / Doctor / Insurer Browser"] -->|"1. Sign Tx (ECDSA secp256k1)"| MM["MetaMask + Wagmi/Viem"]
    MM -->|"2. On-Chain State & Claims"| SC["ArogyaSutra.sol (Ethereum / Hardhat)"]
    D["Doctor Browser"] -->|"3. Encrypt Report (AES-256-GCM)"| WC["Web Crypto API"]
    WC -->|"4. Pin Ciphertext via /api/upload"| IPFS["Pinata IPFS (SHA-256 CID)"]
    SC -->|"5. Store CID & Trigger Claim"| SC
    IPFS -->|"6. Fetch & Decrypt In-Browser"| P
```

### How It Works (End-to-End Flow)
1. **Register Your Role:** Users connect their MetaMask wallet and register once on-chain as a **Patient**, **Doctor**, or **Insurance Provider** (no centralized password database).
2. **Purchase Health Insurance:** Insurance Providers create policies (`coverValue`, `yearlyPremium`, `periodYears`). Patients browse providers and purchase a policy directly on-chain (`1 INR = 1e12 wei`).
3. **Patient-Controlled Record Sharing:** Patients search/select a registered Doctor (or enter their email) to grant access (`grantAccessByEmail`), and can revoke access at any time (`revokeAccess`).
4. **Encrypted Diagnosis &amp; Prescription Upload:** Authorized Doctors submit diagnoses, treatments, INR charges, and prescriptions. Uploaded files are **encrypted client-side with AES-256-GCM** before pinning to **Pinata IPFS**, with only the CID stored on-chain.
5. **Automated Claim Settlement:** When a Doctor adds a diagnosis with `charges > 0` for an insured Patient with sufficient remaining cover, a **Pending Claim** is automatically created for their Insurance Provider. Approving the claim transfers ETH directly to the Doctor, deducts the remaining cover, and marks the billing transaction **Settled**.

---

## ✨ Key Features

| Role | Capabilities |
| :--- | :--- |
| **👤 Patient** | • **Summary Stat Cards:** View **Authorized Doctors**, **Remaining Cover**, and **Total Bills** at a glance<br>• **Search &amp; Select Doctor:** 2-column doctor search + dropdown (automatically filters out already-authorized doctors) plus manual email input, with 1-click **Revoke**<br>• **My ArogyaSutra Health QR Card:** Printable QR identification card for quick hospital check-in<br>• **Senior-Friendly Medical Records Modal:** **AES-256 Encrypted** badge, in-browser prescription decryption, **🔊 Listen** voice read-aloud (`SpeechSynthesis`), and **Print Records**<br>• **Insurance &amp; Billing:** Browse 50+ providers &amp; policies, buy a policy, track **Insurance Claim** status (`Claim Pending` / `Approved` / `Rejected` / `Self-Pay`), and pay self-pay bills |
| **🩺 Doctor** | • **Summary Stat Cards:** Track **My Patients**, **Total Consultations**, and **Total Billed (₹)**<br>• **Authorized Patients Table:** View only patients who have granted access, inspect their encrypted medical history, and submit new diagnoses<br>• **Encrypted IPFS Uploads:** Prescriptions/reports are encrypted with **AES-256-GCM** before uploading via `/api/upload` |
| **🏢 Insurance Provider** | • **Summary Stat Cards:** Monitor **Active Policies**, **Insured Customers**, and **Pending Claims**<br>• **Policy Management:** Create new health insurance policies with custom INR coverage, annual premium, and duration<br>• **Claims &amp; Verification:** Inspect customer medical records and **Approve / Reject** claims with instant on-chain ETH payout |

---

## 🔐 Cryptography &amp; Security Model

- **ECDSA (`secp256k1`) Digital Signatures:** Every state-changing transaction (`register`, `grantAccessByEmail`, `addDiagnosis`, `buyPolicy`, `approveClaim`) is cryptographically signed by the user's private key and verified on-chain.
- **Keccak-256 Hashing:** Wallet addresses, block hashes, and transaction hashes rely on Keccak-256 for tamper-evident auditability.
- **AES-256-GCM Client-Side Encryption (`web/src/lib/crypto.ts`):** Medical reports are encrypted in-browser using Web Crypto `AES-GCM` (256-bit key derived via `SHA-256` with a random 12-byte IV per file) before pinning to IPFS, and decrypted on the fly for authorized viewers.
- **IPFS Content Addressing (`SHA-256` CID):** Any alteration to an uploaded file changes its Content Identifier (CID), guaranteeing document integrity.
- **HD Wallet Key Derivation (`BIP-39` / `BIP-44`):** Local testing accounts are deterministically derived from a master mnemonic via PBKDF2-HMAC-SHA512.

---

## 📁 Project Structure

```text
ArogyaSutra/
├── .github/workflows/ci.yml           # GitHub Actions CI (Contracts tests + Web lint & build)
├── .gitignore
├── README.md
├── contracts/
│   ├── contracts/ArogyaSutra.sol      # Core Solidity smart contract (v0.8.24)
│   ├── scripts/
│   │   ├── deploy.js                  # Deploys ArogyaSutra to localhost or Sepolia
│   │   └── seed.js                    # Seeds 250 demo users + 100 policies (#0–#49 free)
│   ├── test/ArogyaSutra.test.js       # Hardhat Mocha & Chai test suite
│   ├── hardhat.config.js              # Optimizer, viaIR, 300 local accounts, Sepolia config
│   └── package.json
└── web/
    ├── src/
    │   ├── app/
    │   │   ├── api/upload/route.ts    # Server-side Pinata IPFS pinning endpoint
    │   │   ├── dashboard/page.tsx     # Patient, Doctor & Insurer views + QR Card + Voice + Print
    │   │   ├── login/page.tsx         # Wallet authentication page
    │   │   ├── register/page.tsx      # Role-based registration with chain guard
    │   │   ├── globals.css            # Tailwind CSS v4 & font variables
    │   │   ├── layout.tsx             # Plus Jakarta Sans, JetBrains Mono & Footer
    │   │   └── page.tsx               # Home page (Hero, How It Works, Security highlights)
    │   ├── components/
    │   │   ├── Navbar.tsx             # Navigation bar, active network pill & Log Out
    │   │   └── Web3Provider.tsx       # Wagmi + TanStack Query provider
    │   └── lib/
    │       ├── contract.ts            # AROGYA_SUTRA_ABI, Hardhat/Sepolia config, error formatter
    │       ├── crypto.ts              # AES-256-GCM encryption & decryption helpers
    │       ├── ipfs.ts                # Pinata upload & gateway helpers
    │       └── useIsMounted.ts        # Hydration-safe mount hook
    ├── .env.local                     # Local environment secrets (gitignored)
    ├── next.config.ts
    └── package.json
```

---

## 📜 Smart Contract Overview

`contracts/contracts/ArogyaSutra.sol` (Solidity `0.8.24`, `WEI_PER_INR = 1e12`):

- **User &amp; Access Control:** `register`, `grantAccessByEmail`, `revokeAccess`
- **Clinical &amp; Billing:** `addDiagnosis`, `payBill`
- **Insurance &amp; Claims:** `createPolicy`, `buyPolicy`, `approveClaim`, `rejectClaim`
- **View Getters:** `getAllDoctors`, `getAllInsurers`, `getPatientDoctors`, `getDoctorPatients`, `getPatientRecords`, `getPoliciesByInsurer`, `getUserTransactions`, `getInsurerCustomers`, `getInsurerClaims`

---

## 🛠️ Tech Stack

- **Blockchain &amp; Smart Contracts:** Solidity `0.8.24`, Hardhat, Ethers.js, Mocha &amp; Chai
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Web3 Integration:** Wagmi, Viem, MetaMask
- **Decentralized Storage:** Pinata IPFS (`/api/upload`)

---

## 🚀 Setup &amp; Running Locally

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [MetaMask](https://metamask.io/) browser extension
- A free [Pinata](https://pinata.cloud/) JWT for IPFS uploads

### 2. Install Dependencies
```bash
cd contracts
npm install

cd ../web
npm install
```

### 3. Configure Environment Variables
Create `web/.env.local`:
```env
NEXT_PUBLIC_CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
PINATA_JWT=your_pinata_jwt_here
```

### 4. Start Local Blockchain, Run Tests, Deploy &amp; Seed
Hardhat is configured with **300 pre-funded accounts** (`#0`–`#49` kept free for manual testing; `#50`–`#299` seeded as **100 Patients**, **100 Doctors**, **50 Insurance Providers**, and **100 Policies**).

**Terminal 1 — Start Hardhat Node:**
```bash
cd contracts
npx hardhat node
```

**Terminal 2 — Test, Deploy &amp; Seed:**
```bash
cd contracts
npx hardhat test
npx hardhat run scripts/deploy.js --network localhost
npx hardhat run scripts/seed.js --network localhost
```

### 5. Lint, Build &amp; Run the Web App
**Terminal 3 — Start Next.js:**
```bash
cd web
npm run lint
npm run build
npm run dev
```

### 6. Connect MetaMask
1. Add/select **Hardhat Local** in MetaMask:
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** `ETH`
2. Import any free test account (`#0`–`#49`) from Terminal 1 into MetaMask.
3. Open [http://localhost:3000](http://localhost:3000) and register as a **Patient**, **Doctor**, or **Insurance Provider**!

> **Tip:** If you restart `npx hardhat node`, clear MetaMask's local nonce cache once via **MetaMask → Settings → Developer tools → Delete activity and nonce data**.

---

## 🔮 Future Prospects

1. **Social / Email Embedded Wallets (Privy / Web3Auth) &amp; ERC-4337 Gasless Transactions:** Enable elderly and non-technical patients to sign in with Google or Email OTP without installing MetaMask or holding ETH for gas.
2. **ERC-721 NFT Insurance Policies:** Mint each purchased insurance policy as a verifiable, non-fungible token on-chain.
3. **ML-Based Premium Estimation:** Predict personalized annual premiums using patient age, medical history, and coverage preferences.

---

<div align="center">

Built by **Anwesha Roy** • [GitHub Repository](https://github.com/anweshaaroy/ArogyaSutra)

</div>
