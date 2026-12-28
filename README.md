<div align="center">

# 🏥 MediChain
### Zero-Trust Decentralized Medical Record-Sharing Platform

[![MediChain CI](https://github.com/anweshaaroy/medichain/actions/workflows/ci.yml/badge.svg)](https://github.com/anweshaaroy/medichain/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-f7df1e?logo=ethereum&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)
![IPFS](https://img.shields.io/badge/Storage-Pinata%20IPFS-65c2cb)
![Web Crypto](https://img.shields.io/badge/Crypto-AES--256--GCM%20%2B%20RSA--OAEP-10b981)

**Encrypt locally. Verify on-chain. Share on your terms.**

[Features](#-key-features) • [Architecture](#-system-architecture) • [Security Model](#-security--threat-model) • [Smart Contract](#-smart-contract-api) • [Setup](#-setup--running-locally) • [Walkthrough](#-end-to-end-walkthrough)

</div>

---

## 📖 Overview

Traditional healthcare portals store sensitive medical records in centralized databases, exposing patients to data breaches, vendor lock-in, and opaque third-party access. **MediChain** returns full ownership to the patient using **client-side cryptography**, **IPFS**, and **Ethereum smart contracts**:

- **Zero-Knowledge Storage:** Pinata IPFS stores only **AES-256-GCM ciphertext**—never plaintext files or decryption keys.
- **Cryptographic Ownership:** Only the patient's wallet signature (`personal_sign`) derives the master key required to unwrap record keys.
- **Tamper-Proof Integrity:** Plaintext **SHA-256** hashes (`bytes32`) are anchored on-chain and verified automatically upon decryption.
- **Immutable Accountability:** Every doctor verification, time-bound grant, revocation, and record retrieval is logged on-chain.

---

## ✨ Key Features

| Portal | Capabilities |
| :--- | :--- |
| **🛡️ Admin (`/admin`)** | • Verify or revoke doctor wallets with clinical profiles (**Name** & **Department**)<br>• Live on-chain **Verified Doctors Directory** with 1-click revoke<br>• Deployer-only access guard & status lookup |
| **👤 Patient (`/patient`)** | • **Encrypted Inbox** to receive doctor-issued prescriptions & reports<br>• Categorized uploads (`Lab Report`, `Prescription`, `X-Ray / MRI`, `Discharge Summary`, `General`)<br>• **1-Click Verified Doctor Selector** & **Time-Bound Access** (`Permanent`, `24h`, `7d`, `30d`)<br>• Filename search, category filters, **Access History** audit log & **CSV Export** |
| **🩺 Doctor (`/doctor`)** | • **Shared Patients** quick-select bar (zero manual address copy-pasting)<br>• **In-Browser Preview Modal** (Images & PDFs) with **SHA-256 Verified** badge<br>• **Two-Way Clinical Flow:** Issue encrypted prescriptions/reports directly to patients |

---

## 🏗 System Architecture

```mermaid
flowchart LR
    P["Patient Browser"] -->|"1. Sign personal_sign -> Master Key"| WC["Web Crypto API"]
    WC -->|"2. SHA-256 Hash + AES-256-GCM Encrypt"| IPFS["Pinata IPFS (Ciphertext Only)"]
    WC -->|"3. Wrap DEK + Store Hash & CID"| SC["MediChain Smart Contract"]
    D["Verified Doctor"] -->|"4. Register RSA-OAEP Public Key + Backup"| SC
    P -->|"5. Unwrap DEK & Wrap with Doctor RSA PubKey"| SC
    D -->|"6. getRecord() Logs Audit + Unwrap DEK"| SC
    IPFS -->|"7. Fetch Ciphertext, Decrypt & Verify SHA-256"| D
```

### Cryptographic Lifecycle
1. **Master Key Derivation:** User signs a deterministic message via MetaMask `personal_sign`, deriving an **AES-256-GCM Master Key** via **PBKDF2** (100,000 iterations, SHA-256), cached per tab in `sessionStorage`.
2. **Per-File Encryption:** Each uploaded file is hashed (`SHA-256`) and encrypted with a fresh random **256-bit AES-GCM Data Encryption Key (DEK)** and a 12-byte random IV.
3. **Asymmetric Key Wrapping & Backup:** Users generate a **2048-bit RSA-OAEP** keypair in-browser. The public key and signature-encrypted private key backup are stored on-chain (`registerEncryptionKeys`) for cross-device recovery.

---

## 🔐 Security & Threat Model

| Threat / Requirement | MediChain Mitigation |
| :--- | :--- |
| **Public IPFS Exposure** | Only AES-256-GCM ciphertext is pinned to IPFS; keys never leave the client unencrypted. |
| **Public Wallet Addresses** | Master keys are derived from secret `personal_sign` signatures, never from public `0x...` addresses. |
| **File Tampering** | Plaintext `bytes32` SHA-256 hash stored on-chain is re-computed and verified in-browser after decryption. |
| **Unauthorized Access** | Smart contract enforces `doctorProfiles[doctor].isVerified` and `hasAccess(recordId, doctor)`. |
| **Stale Permissions** | Patients can set `permissionExpiry` (`24h`, `7d`, `30d`) or call `revokeAccess()`, deleting `sharedEncryptedKeys`. |
| **Auditability** | Every retrieval via `getRecord()` appends an immutable `AccessLog` and emits `RecordAccessed`. |

---

## 📜 Smart Contract API (`MediChain.sol`)

| Function | Caller | Purpose |
| :--- | :--- | :--- |
| `verifyDoctor(doctor, name, specialty)` | Admin | Whitelists a doctor wallet with clinical profile metadata. |
| `revokeDoctor(doctor)` | Admin | Revokes a doctor's platform verification. |
| `registerEncryptionKeys(pubKey, encPrivKey)` | Any User | Stores RSA-OAEP public key & encrypted private key backup. |
| `uploadRecord(cid, fileName, category, fileHash, ownerKey)` | Patient | Anchors encrypted record metadata, SHA-256 hash & wrapped DEK. |
| `uploadRecordForPatient(patient, cid, fileName, category, fileHash, patientKey, doctorKey)` | Verified Doctor | Issues an encrypted prescription/report to a patient's inbox. |
| `grantAccess(recordId, doctor, durationSeconds, doctorKey)` | Patient | Grants permanent or time-bound access with RSA-wrapped DEK. |
| `revokeAccess(recordId, doctor)` | Patient | Revokes access and deletes the doctor's wrapped key. |
| `getRecord(recordId)` | Patient / Permitted Doctor | Verifies authorization & expiry, then logs access on-chain. |

---

## 🛠 Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Web3:** Wagmi v3, Viem v2, MetaMask SDK
- **Smart Contracts:** Solidity `^0.8.24`, Hardhat, Chai / Mocha Unit Tests
- **Storage & Crypto:** Pinata IPFS API, Browser Web Crypto API (`AES-GCM`, `PBKDF2`, `RSA-OAEP`, `SHA-256`)
- **CI/CD:** GitHub Actions (Automated Hardhat Tests + ESLint + Next.js Production Build)

---

## 📁 Project Structure

```text
medichain-main/
├── .github/workflows/
│   └── ci.yml                      # Automated Hardhat tests & Next.js build CI
├── contracts/                      # Hardhat & Solidity Smart Contracts
│   ├── contracts/
│   │   └── MediChain.sol           # Zero-Trust E2EE, doctor profiles, expiry & audit logs
│   ├── scripts/
│   │   └── deploy.js               # Localhost / network deployment script
│   ├── test/
│   │   └── MediChain.test.js       # Automated Hardhat + Chai unit tests
│   ├── hardhat.config.js           # Solidity 0.8.24 & network configuration
│   └── package.json
├── web/                            # Next.js 16 (App Router) Frontend
│   ├── src/
│   │   ├── app/
│   │   │   ├── admin/page.tsx      # Admin Portal (verify/revoke doctors + directory)
│   │   │   ├── doctor/page.tsx     # Doctor Portal (RSA setup, preview, two-way Rx)
│   │   │   ├── patient/
│   │   │   │   ├── page.tsx        # Patient Portal (search, expiry, audit CSV export)
│   │   │   │   └── upload/page.tsx # Client-side AES-GCM + SHA-256 upload
│   │   │   ├── api/upload/route.ts # Pinata IPFS pinning API route
│   │   │   ├── layout.tsx          # App shell & active navigation
│   │   │   └── page.tsx            # Landing page with live on-chain stats
│   │   ├── components/
│   │   │   ├── NavbarLinks.tsx
│   │   │   ├── WalletConnectButton.tsx
│   │   │   └── Web3Provider.tsx
│   │   └── lib/
│   │       ├── contract.ts         # Contract ABI, Wagmi config & error formatter
│   │       ├── crypto.ts           # Web Crypto (PBKDF2, AES-GCM, RSA-OAEP, SHA-256)
│   │       ├── ipfs.ts             # IPFS upload & gateway fetch helpers
│   │       └── useIsMounted.ts     # SSR hydration-safe mount hook
│   ├── .env.example                # Environment variables template
│   └── package.json
├── .gitignore
└── README.md
```

---

## 🚀 Setup & Running Locally

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [MetaMask](https://metamask.io/) browser extension
- Free [Pinata](https://app.pinata.cloud/) account (for `PINATA_JWT`)

### 2. Install & Run Smart Contract Tests
```bash
cd contracts
npm install
npm test
```

### 3. Start Local Blockchain & Deploy Contract
**Terminal 1 (keep running):**
```bash
cd contracts
npx hardhat node
```
*(Note the printed Private Keys for **Account #0**, **Account #1**, and **Account #2**.)*

**Terminal 2:**
```bash
cd contracts
npx hardhat run scripts/deploy.js --network localhost
```

### 4. Configure Environment & Start Frontend
Copy `web/.env.example` to `web/.env.local` and add your deployed contract address and Pinata credentials:
```env
NEXT_PUBLIC_CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
PINATA_API_KEY=your_pinata_api_key
PINATA_API_SECRET=your_pinata_api_secret
PINATA_JWT=your_pinata_jwt
```

Start the frontend:
```bash
cd web
npm install
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 5. MetaMask Configuration
1. Add a custom network:
   - **Network Name:** `Hardhat Local`
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** `ETH`
2. Import **Account #0 (Admin)**, **Account #1 (Patient)**, and **Account #2 (Doctor)** using their Private Keys from Terminal 1.
3. **Note on Restarts:** Whenever you restart `npx hardhat node`, open MetaMask → **Settings → Advanced → Clear activity tab data** on each imported account to reset cached nonces.

---

## 🧪 End-to-End Walkthrough

1. **Admin (`Account #0`) → `/admin`:** Verify Account #2 with a Name (e.g., `Dr. Parth Sen`) and Department (`Cardiology`).
2. **Doctor (`Account #2`) → `/doctor`:** Click **Enable Encrypted Access** to generate and register an RSA-OAEP keypair + encrypted backup.
3. **Patient (`Account #1`) → `/patient`:** Click **Enable Encrypted Inbox** so doctors can send encrypted prescriptions.
4. **Patient (`Account #1`) → `/patient/upload`:** Select a category, choose a PDF/image, authorize the session signature, and upload.
5. **Patient (`Account #1`) → `/patient`:** Click **Manage Access**, pick the verified doctor from the list, select a duration (`Permanent`, `24h`, `7d`, or `30d`), and click **Grant Access**.
6. **Doctor (`Account #2`) → `/doctor`:** Select the patient under **Shared Patients**, then click **Preview** (in-browser modal with **SHA-256 Verified** badge) or **Decrypt & Download**. Optionally click **Send Prescription / Report** to test two-way clinical sharing.
7. **Patient (`Account #1`) → `/patient`:** View the doctor-issued prescription under **My Records**, inspect the **Access History** tab, and click **Export CSV**.
