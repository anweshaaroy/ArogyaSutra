<div align="center">

# 🏥 ArogyaSutra
### Decentralized Medical Records &amp; Health Insurance Platform

[![CI](https://github.com/anweshaaroy/ArogyaSutra/actions/workflows/ci.yml/badge.svg)](https://github.com/anweshaaroy/ArogyaSutra/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?style=flat-square&logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-f7df1e?style=flat-square&logo=ethereum&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript)
![Pinata IPFS](https://img.shields.io/badge/IPFS-Pinata-65c2cb?style=flat-square)
![Cryptography](https://img.shields.io/badge/Crypto-AES--256--GCM%20%7C%20ECDSA-10b981?style=flat-square)

**Patient-owned medical records. AES-256 encrypted IPFS storage. Instant on-chain insurance claims.**

[Overview](#-overview) • [Architecture](#-architecture) • [Features](#-features) • [Security](#-cryptography--security) • [Smart Contract](#-smart-contract) • [Quick Start](#-quick-start) • [Roadmap](#-roadmap)

</div>

---

## 📖 Overview

| Challenge | How ArogyaSutra Solves It |
| :--- | :--- |
| **Fragmented Records** | Stores portable medical history on Ethereum &amp; IPFS across clinics |
| **Privacy &amp; Breaches** | Patient-controlled access (`Grant` / `Revoke`) + client-side `AES-256-GCM` encryption |
| **Slow Insurance Claims** | Smart contracts trigger &amp; settle claims directly in ETH (`1 INR = 1e12 wei`) |
| **Elderly Accessibility** | Large readable UI, **🔊 Voice Read-Aloud**, **Print**, &amp; **Health QR Card** |

---

## 🏗 Architecture

```mermaid
flowchart LR
    U["Patient / Doctor / Insurer"] -->|"ECDSA Signed Tx"| MM["MetaMask + Wagmi/Viem"]
    MM -->|"Access, Policies & Claims"| SC["ArogyaSutra.sol"]
    D["Doctor Browser"] -->|"AES-256-GCM Encrypt"| WC["Web Crypto API"]
    WC -->|"/api/upload"| IPFS["Pinata IPFS (SHA-256 CID)"]
    IPFS -->|"Fetch & Decrypt In-Browser"| U
```

---

## ✨ Features

### 👤 Patient Portal
- **Summary Metrics:** Live cards for **Authorized Doctors**, **Remaining Cover**, and **Total Bills**.
- **Doctor Access Control:** 2-column **Search &amp; Select Doctor** dropdown (filters already-authorized doctors) or email input, with 1-click **Revoke**.
- **Health QR Card:** Printable **My ArogyaSutra Health QR Card** (isolated print view) for hospital check-in.
- **Medical Records Viewer:** In-browser **AES-256-GCM** prescription decryption, **🔊 Listen** voice read-aloud, and **Print Records**.
- **Insurance &amp; Billing:** Browse 50+ insurers &amp; policies, buy coverage, track **Insurance Claim** status, and pay self-pay bills.

### 🩺 Doctor Portal
- **Summary Metrics:** Live cards for **My Patients**, **Total Consultations**, and **Total Billed (₹)**.
- **Clinical Workflow:** View authorized patient histories, add diagnoses with INR charges, and upload **AES-256-GCM encrypted** prescriptions to IPFS.

### 🏢 Insurance Provider Portal
- **Summary Metrics:** Live cards for **Active Policies**, **Insured Customers**, and **Pending Claims**.
- **Policy &amp; Claim Management:** Create insurance policies, inspect customer records, and **Approve / Reject** claims with direct on-chain payout.

---

## 🔐 Cryptography &amp; Security

| Layer | Standard | Role in ArogyaSutra |
| :--- | :--- | :--- |
| **Identity &amp; Signing** | `ECDSA (secp256k1)` | Every on-chain action is signed by the user's wallet |
| **Ledger Integrity** | `Keccak-256` | Immutable transaction, block, and address hashing |
| **File Confidentiality** | `AES-256-GCM` | Client-side encryption (`web/src/lib/crypto.ts`) with random 12-byte IV |
| **Report Integrity** | `IPFS SHA-256 CID` | Content-addressed storage detects any file tampering |
| **Wallet Derivation** | `BIP-39 / BIP-44` | Deterministic HD test accounts for local development |

---

## 📜 Smart Contract

[`contracts/contracts/ArogyaSutra.sol`](contracts/contracts/ArogyaSutra.sol) — Solidity `0.8.24`:

- **Access &amp; Identity:** `register`, `grantAccessByEmail`, `revokeAccess`
- **Diagnosis &amp; Billing:** `addDiagnosis`, `payBill`
- **Insurance:** `createPolicy`, `buyPolicy`, `approveClaim`, `rejectClaim`
- **Read Views:** `getAllDoctors`, `getAllInsurers`, `getPatientDoctors`, `getDoctorPatients`, `getPatientRecords`, `getPoliciesByInsurer`, `getUserTransactions`, `getInsurerCustomers`, `getInsurerClaims`

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd contracts && npm install
cd ../web && npm install
```

### 2. Configure `web/.env.local`
```env
NEXT_PUBLIC_CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
PINATA_JWT=your_pinata_jwt_here
```

### 3. Start Blockchain, Test, Deploy &amp; Seed
Hardhat initializes **300 accounts** (`#0`–`#49` free for manual testing; `#50`–`#299` seeded with **100 Patients**, **100 Doctors**, **50 Insurers**, and **100 Policies**).

```bash
# Terminal 1 — Local Ethereum node
cd contracts && npx hardhat node

# Terminal 2 — Test, deploy & seed
cd contracts
npx hardhat test
npx hardhat run scripts/deploy.js --network localhost
npx hardhat run scripts/seed.js --network localhost
```

### 4. Start Web App
```bash
# Terminal 3
cd web
npm run lint && npm run build && npm run dev
```

Connect MetaMask to **Hardhat Local** (`http://127.0.0.1:8545`, Chain ID `31337`), import any free account (`#0`–`#49`), and open [http://localhost:3000](http://localhost:3000).

> **Tip:** After restarting `npx hardhat node`, clear MetaMask's cached nonce via **Settings → Developer tools → Delete activity and nonce data**.

---

## 🔮 Roadmap

- **Embedded Wallets (Privy / Web3Auth) &amp; ERC-4337 Gasless Tx:** Zero-MetaMask Google/Email login for elderly patients.
- **ERC-721 Policy NFTs:** Verifiable on-chain NFT certificates for purchased insurance policies.
- **ML Premium Estimation:** Dynamic premium calculation based on age and health profile.

---

<div align="center">

Built by **Anwesha Roy** • [anweshaaroy/ArogyaSutra](https://github.com/anweshaaroy/ArogyaSutra)

</div>
