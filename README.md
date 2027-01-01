<div align="center">

# 🏥 ArogyaSutra
### Decentralized Medical Records &amp; Health Insurance Platform

[![ArogyaSutra CI](https://github.com/anweshaaroy/ArogyaSutra/actions/workflows/ci.yml/badge.svg)](https://github.com/anweshaaroy/ArogyaSutra/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-f7df1e?logo=ethereum&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)
![IPFS](https://img.shields.io/badge/Storage-Pinata%20IPFS-65c2cb)
![Crypto](https://img.shields.io/badge/Crypto-AES--256--GCM%20%2B%20ECDSA-10b981)

**Patient-owned medical records. AES-256 encrypted IPFS storage. Instant on-chain insurance claims.**

[Architecture](#-architecture) • [Features](#-features) • [Security](#-cryptography--security) • [Structure](#-project-structure) • [Setup](#-local-setup) • [Roadmap](#-future-prospects)

</div>

---

## 📖 Overview

Traditional healthcare systems lock medical records inside fragmented hospital databases, exposing sensitive data to breaches and slowing down insurance claims with manual paperwork.

**ArogyaSutra** puts patients in control using **Ethereum smart contracts**, **client-side AES-256-GCM encryption**, and **Pinata IPFS**:
- **Patient-Owned Privacy:** Only doctors explicitly authorized by the patient can view records or add diagnoses.
- **Zero-Tamper Reports:** Prescriptions are encrypted in-browser before pinning to IPFS, with only the CID stored on-chain.
- **Automated Claims:** Medical bills for insured patients automatically trigger on-chain claims with direct ETH settlement (`1 INR = 1e12 wei`).

---

## 🏗 Architecture

```mermaid
flowchart LR
    U["Patient / Doctor / Insurer"] -->|"Sign Tx (ECDSA)"| MM["MetaMask + Wagmi/Viem"]
    MM -->|"Access, Policies & Claims"| SC["ArogyaSutra.sol (Ethereum)"]
    D["Doctor Browser"] -->|"AES-256-GCM Encrypt"| WC["Web Crypto API"]
    WC -->|"Pin Ciphertext (/api/upload)"| IPFS["Pinata IPFS (SHA-256 CID)"]
    IPFS -->|"Fetch & Decrypt In-Browser"| U
```

---

## ✨ Features

| Role | Capabilities |
| :--- | :--- |
| **👤 Patient** | • Stat cards (**Authorized Doctors**, **Remaining Cover**, **Total Bills**)<br>• Search &amp; select doctors to **Grant / Revoke** access<br>• Printable **My ArogyaSutra Health QR Card** for quick hospital check-in<br>• **Medical Records Modal** with **AES-256-GCM** decryption, **🔊 Voice Read-Aloud**, and **Print**<br>• Browse insurers, buy policies, track **Insurance Claim** status, and pay self-pay bills |
| **🩺 Doctor** | • Stat cards (**My Patients**, **Total Consultations**, **Total Billed**)<br>• View authorized patient histories &amp; submit diagnoses with INR charges<br>• Upload **AES-256-GCM encrypted** prescriptions to Pinata IPFS |
| **🏢 Insurance Provider** | • Stat cards (**Active Policies**, **Insured Customers**, **Pending Claims**)<br>• Create health insurance policies (cover, yearly premium, duration)<br>• Review customer records &amp; **Approve / Reject** claims with direct on-chain payout |

---

## 🔐 Cryptography &amp; Security

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Authentication &amp; Tx** | `ECDSA (secp256k1)` | Cryptographic wallet signatures verified on-chain |
| **Ledger Integrity** | `Keccak-256` | Immutable block, transaction, and address hashing |
| **File Encryption** | `AES-256-GCM` | Client-side encryption/decryption via Web Crypto API |
| **Document Hash** | `IPFS SHA-256 CID` | Content-addressed, tamper-proof report verification |
| **Key Derivation** | `BIP-39 / BIP-44` | Deterministic HD wallet generation for local testing |

---

## 📁 Project Structure

```text
ArogyaSutra/
├── .github/workflows/ci.yml        # CI pipeline (Contracts tests + Web lint & build)
├── contracts/
│   ├── contracts/ArogyaSutra.sol   # Smart contract (Patient, Doctor, Insurer, Claims)
│   ├── scripts/deploy.js           # Deployment script (localhost / Sepolia)
│   ├── scripts/seed.js             # Seeds 250 users + 100 policies (#0–#49 free)
│   ├── test/ArogyaSutra.test.js    # Hardhat Mocha & Chai unit tests
│   └── hardhat.config.js           # Solidity 0.8.24 + 300 accounts + Sepolia config
└── web/
    ├── src/app/
    │   ├── api/upload/route.ts     # Server-side Pinata IPFS upload route
    │   ├── dashboard/page.tsx      # Role dashboards, QR Card, Voice & Print modals
    │   ├── login/page.tsx          # MetaMask wallet login
    │   ├── register/page.tsx       # Role registration with chain guard
    │   ├── layout.tsx              # Plus Jakarta Sans, JetBrains Mono & Footer
    │   └── page.tsx                # Landing page (Hero, How It Works, Security)
    ├── src/components/             # Navbar (network badge) & Web3Provider
    └── src/lib/                    # contract.ts, crypto.ts, ipfs.ts, useIsMounted.ts
```

---

## 🚀 Local Setup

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

### 3. Run Blockchain, Tests, Deploy &amp; Seed
Hardhat provides **300 accounts** (`#0`–`#49` free for manual testing; `#50`–`#299` seeded as **100 Patients**, **100 Doctors**, **50 Insurers**, and **100 Policies**).

```bash
# Terminal 1 — Start local node
cd contracts && npx hardhat node

# Terminal 2 — Test, deploy & seed
cd contracts
npx hardhat test
npx hardhat run scripts/deploy.js --network localhost
npx hardhat run scripts/seed.js --network localhost
```

### 4. Run Web App
```bash
# Terminal 3
cd web
npm run lint && npm run build && npm run dev
```

Connect MetaMask to **Hardhat Local** (`http://127.0.0.1:8545`, Chain ID `31337`), import any free account (`#0`–`#49`), and open [http://localhost:3000](http://localhost:3000).

> **Note:** After restarting `npx hardhat node`, clear MetaMask's local nonce via **Settings → Developer tools → Delete activity and nonce data**.

---

## 🔮 Future Prospects

1. **Embedded Wallets (Privy / Web3Auth) &amp; ERC-4337 Gasless Tx:** Let elderly and non-technical users log in via Google/Email OTP with zero MetaMask or gas setup.
2. **ERC-721 NFT Insurance Policies:** Represent each purchased policy as a verifiable on-chain NFT.
3. **ML Premium Estimation:** Predict personalized policy premiums from patient age and health profile.

---

<div align="center">

Built by **Anwesha Roy** • [GitHub](https://github.com/anweshaaroy/ArogyaSutra)

</div>
