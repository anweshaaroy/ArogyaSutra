# 🏥 MediChain — Zero-Trust Decentralized Medical Records

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-f7df1e?logo=ethereum)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)
![IPFS](https://img.shields.io/badge/Storage-Pinata%20IPFS-65c2cb)
![Web Crypto](https://img.shields.io/badge/Crypto-AES--GCM%20%2B%20RSA--OAEP-10b981)

**MediChain** is a decentralized, end-to-end encrypted (E2EE) medical record-sharing platform built on **Ethereum (Solidity / Hardhat)**, **IPFS (Pinata)**, and **Next.js**. Patients encrypt their medical files locally in the browser using per-file **AES-256-GCM** keys, compute on-chain **SHA-256** integrity hashes, store only ciphertext on IPFS, and grant **time-bound, revocable access** to verified doctors via **RSA-OAEP** asymmetric key wrapping and immutable on-chain audit logs.

---

## 🎯 Problem & Solution

Traditional healthcare portals store sensitive medical files in centralized databases where breaches, unauthorized insider access, and opaque data sharing are common risks. **MediChain** shifts ownership back to the patient:

- **Zero-Knowledge Storage:** Pinata IPFS only ever receives AES-256-GCM ciphertext—never plaintext files or decryption keys.
- **Cryptographic Ownership:** Only the patient's wallet signature (`personal_sign`) can unlock their master key and authorize sharing.
- **Clinical Accountability:** Every doctor verification, permission grant/revocation, and record access is immutably logged on-chain.

---

## ✨ Key Features

### 🔐 Zero-Trust End-to-End Encryption & Integrity
- **Per-File AES-256-GCM Keys:** Each uploaded file is encrypted locally with a fresh random 256-bit Data Encryption Key (DEK) and a 12-byte random IV.
- **Signature-Derived Master Key:** Master keys are derived via **PBKDF2 (100,000 iterations, SHA-256)** from a secret MetaMask `personal_sign` signature (cached in `sessionStorage` per tab to avoid repetitive prompts).
- **RSA-OAEP Key Wrapping:** Patients and verified doctors generate **2048-bit RSA-OAEP** keypairs in-browser and register their public keys on-chain.
- **Cross-Device Key Backup:** Encrypted RSA private keys are backed up on-chain (`encryptedPrivateKeys`), allowing seamless key restoration on any browser/device via MetaMask signature.
- **Tamper-Proof SHA-256 Verification:** The original file's `bytes32` SHA-256 hash is stored on-chain at upload time and verified automatically after decryption.

### 👥 Role-Based Clinical Portals
- **Admin Portal (`/admin`):**
  - Verify or revoke official doctor wallets with clinical profiles (**Doctor Name** & **Department/Specialty**).
  - Live on-chain verification status lookup and deployer-only access guard.
- **Patient Portal (`/patient` & `/patient/upload`):**
  - Enable **Encrypted Inbox** to receive doctor-issued prescriptions/reports.
  - Upload categorized medical records (`Lab Report`, `Prescription`, `X-Ray / MRI`, `Discharge Summary`, `General`).
  - **1-Click Verified Doctor Selector** in the Grant Access modal (no manual address copy-pasting required).
  - **Time-Bound Access Control:** Grant `Permanent`, `24 Hours`, `7 Days`, or `30 Days` access, or revoke anytime.
  - **On-Chain Access Audit Log:** View which doctor accessed which record and when.
- **Doctor Portal (`/doctor`):**
  - **Shared Patients Quick-Select:** Instantly switch between patients who have granted access.
  - **In-Browser Decrypt & Preview Modal:** Preview decrypted images (`PNG`, `JPG`, `WEBP`, `GIF`) and `PDF` documents directly in-browser with a **SHA-256 Verified** badge, or download securely.
  - **Two-Way Clinical Flow:** Issue encrypted prescriptions or diagnostic reports directly to a patient's Encrypted Inbox.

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

---

## 🛡️ Security & Threat Model

| Threat / Requirement | MediChain Mitigation |
| :--- | :--- |
| **Public IPFS Storage** | Files are encrypted client-side with a fresh random 256-bit AES-GCM key and 12-byte IV before upload. |
| **Public Wallet Addresses** | Master keys are derived from a secret `personal_sign` ECDSA signature via PBKDF2, never from public addresses. |
| **File Tampering / Corruption** | Plaintext `bytes32` SHA-256 hash is stored on-chain and re-verified in-browser upon decryption. |
| **Unauthorized Practitioners** | Smart contract enforces `doctorProfiles[doctor].isVerified` (Admin-only) and `hasAccess(recordId, doctor)`. |
| **Indefinite Access Exposure** | Patients can set `permissionExpiry` (`24h`, `7d`, `30d`) or call `revokeAccess()`, which deletes `sharedEncryptedKeys`. |
| **Auditability** | Every retrieval via `getRecord()` appends an `AccessLog` entry and emits `RecordAccessed(recordId, doctor)`. |

---

## 📜 Smart Contract Overview (`MediChain.sol`)

| Function | Caller | Description |
| :--- | :--- | :--- |
| `verifyDoctor(doctor, name, specialty)` | Admin | Whitelists a doctor wallet with clinical profile metadata. |
| `revokeDoctor(doctor)` | Admin | Revokes a doctor's verified status. |
| `registerEncryptionKeys(pubKey, encPrivKey)` | Any User | Registers RSA-OAEP public key and encrypted private key backup. |
| `uploadRecord(cid, fileName, category, fileHash, ownerKey)` | Patient | Stores encrypted record metadata, SHA-256 hash, and wrapped DEK. |
| `uploadRecordForPatient(patient, cid, fileName, category, fileHash, patientKey, doctorKey)` | Verified Doctor | Issues an encrypted prescription/report to a patient's inbox. |
| `grantAccess(recordId, doctor, durationSeconds, doctorKey)` | Patient | Grants permanent or time-bound access with an RSA-wrapped DEK. |
| `revokeAccess(recordId, doctor)` | Patient | Revokes access and deletes the doctor's wrapped key. |
| `getRecord(recordId)` | Patient / Permitted Doctor | Enforces authorization + expiry and logs doctor access on-chain. |

---

## 🛠 Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Web3:** Wagmi v3, Viem v2, MetaMask SDK
- **Smart Contracts:** Solidity `^0.8.24`, Hardhat, Chai / Mocha Unit Tests
- **Storage & Cryptography:** Pinata IPFS API, Browser Web Crypto API (`AES-GCM`, `PBKDF2`, `RSA-OAEP`, `SHA-256`)

---

## 📁 Project Structure

```text
medichain-main/
├── contracts/                      # Hardhat & Solidity Smart Contracts
│   ├── contracts/
│   │   └── MediChain.sol           # Zero-Trust E2EE, doctor profiles, expiry & audit logs
│   ├── scripts/
│   │   └── deploy.js               # Localhost / network deployment script
│   ├── test/
│   │   └── MediChain.test.js       # Automated Hardhat + Chai unit tests
│   ├── hardhat.config.js           # Solidity 0.8.24 & network configuration
│   └── package.json
│
├── web/                            # Next.js 16 (App Router) Frontend
│   ├── src/
│   │   ├── app/
│   │   │   ├── admin/page.tsx      # Admin Portal (verify/revoke doctors + profiles)
│   │   │   ├── doctor/page.tsx     # Doctor Portal (RSA setup, preview, two-way Rx)
│   │   │   ├── patient/
│   │   │   │   ├── page.tsx        # Patient Portal (records, expiry, audit history)
│   │   │   │   └── upload/page.tsx # Client-side AES-GCM + SHA-256 upload
│   │   │   ├── api/upload/route.ts # Pinata IPFS pinning API route
│   │   │   ├── layout.tsx          # App shell & navigation
│   │   │   └── page.tsx            # Landing & role-based redirect
│   │   ├── components/
│   │   │   ├── WalletConnectButton.tsx
│   │   │   └── Web3Provider.tsx
│   │   └── lib/
│   │       ├── contract.ts         # Contract ABI, Wagmi config & categories
│   │       ├── crypto.ts           # Web Crypto (PBKDF2, AES-GCM, RSA-OAEP, SHA-256)
│   │       └── ipfs.ts             # IPFS upload & gateway fetch helpers
│   ├── .env.example                # Environment variables template
│   ├── .env.local                  # Local secrets (gitignored)
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## 🚀 Setup & Running Locally

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [MetaMask](https://metamask.io/) browser extension
- Free [Pinata](https://app.pinata.cloud/) account (for `PINATA_JWT`)

### 2. Install Dependencies & Run Smart Contract Tests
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
Copy `web/.env.example` to `web/.env.local` and fill in your deployed contract address and Pinata credentials:
```env
NEXT_PUBLIC_CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
PINATA_API_KEY=your_pinata_api_key
PINATA_API_SECRET=your_pinata_api_secret
PINATA_JWT=your_pinata_jwt
```

Start the Next.js development server:
```bash
cd web
npm install
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 5. MetaMask Configuration
1. Add the local network manually:
   - **Network Name:** `Hardhat Local`
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** `ETH`
2. Import **Account #0 (Admin)**, **Account #1 (Patient)**, and **Account #2 (Doctor)** using their Private Keys from Terminal 1.
3. **Important on Restarts:** Whenever you restart `npx hardhat node`, open MetaMask → **Settings → Advanced → Clear activity tab data** for each imported account to reset cached nonces.

---

## 🧪 End-to-End Demo Walkthrough

1. **Admin (`Account #0`) → `/admin`:** Enter Account #2's address, Doctor Name (e.g., `Dr. Parth Sen`), and Department (`Cardiology`), then click **Verify Doctor**.
2. **Doctor (`Account #2`) → `/doctor`:** Click **Enable Encrypted Access** to generate an RSA-OAEP keypair and register the public key + encrypted backup on-chain.
3. **Patient (`Account #1`) → `/patient`:** Click **Enable Encrypted Inbox** so doctors can send encrypted prescriptions directly.
4. **Patient (`Account #1`) → `/patient/upload`:** Select a category, choose a PDF/image, authorize the session signature, and upload.
5. **Patient (`Account #1`) → `/patient`:** Click **Manage Access**, select the verified doctor from the list, choose a duration (`Permanent`, `24 Hours`, `7 Days`, or `30 Days`), and click **Grant Access**.
6. **Doctor (`Account #2`) → `/doctor`:** Click the patient's chip under **Shared Patients**, then click **Preview** (in-browser modal with **SHA-256 Verified** badge) or **Decrypt & Download**. Optionally click **Send Prescription / Report** to test two-way clinical sharing.
7. **Patient (`Account #1`) → `/patient`:** View the doctor-issued prescription under **My Records** and inspect the immutable **Access History** audit log.
