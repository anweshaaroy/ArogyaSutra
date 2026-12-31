<div align="center">

# 🏥 ArogyaSutra
### Decentralized Medical Records &amp; Health Insurance Platform

[![ArogyaSutra CI](https://github.com/anweshaaroy/arogyasutra/actions/workflows/ci.yml/badge.svg)](https://github.com/anweshaaroy/arogyasutra/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-f7df1e?logo=ethereum&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)
![IPFS](https://img.shields.io/badge/Storage-Pinata%20IPFS-65c2cb)
![Web Crypto](https://img.shields.io/badge/Crypto-AES--256--GCM%20%2B%20ECDSA-10b981)

**Patient-owned medical records. Encrypted IPFS storage. Automated on-chain insurance claims.**

[Features](#-key-features) • [Cryptography &amp; Security](#-cryptography--security) • [Tech Stack](#-tech-stack) • [Setup &amp; Running Locally](#-setup--running-locally) • [Future Prospects](#-future-prospects)

</div>

---

## ℹ️ Problem Statement

Patient medical data is often fragmented across centralized hospital databases, exposing sensitive health records to breaches, loss when switching providers, and slow, paper-heavy health insurance claim approvals. **ArogyaSutra** solves this by giving patients full control of their medical records on Ethereum while automating insurance policy purchases and claim settlements via smart contracts.

---

## ✨ Key Features

| Role | Capabilities |
| :--- | :--- |
| **👤 Patient** | • Summary stats (**Authorized Doctors**, **Remaining Cover**, **Total Bills**)<br>• **Search &amp; Select Doctor** dropdown (plus email lookup) to grant or revoke record access<br>• **My Health QR Card** (printable QR code for quick hospital check-in)<br>• **Medical Records Modal** with **AES-256-GCM** in-browser decryption, **🔊 Voice Read-Aloud**, and **Print Records**<br>• Browse insurance providers &amp; policies, buy a policy, track **Insurance Claim** status, and pay self-pay bills |
| **🩺 Doctor** | • Summary stats (**My Patients**, **Total Consultations**, **Total Billed**)<br>• View authorized patients &amp; their encrypted medical history<br>• **Diagnose** patients with disease, treatment, INR charges, and **AES-256-GCM encrypted** prescription upload to Pinata IPFS |
| **🏢 Insurance Provider** | • Summary stats (**Active Policies**, **Insured Customers**, **Pending Claims**)<br>• Create health insurance policies (Cover Value, Yearly Premium, Duration)<br>• Inspect customer medical records &amp; **Approve / Reject** insurance claims with direct on-chain settlement |

---

## 🔐 Cryptography &amp; Security

- **ECDSA (`secp256k1`) Digital Signatures:** Every state-changing action (`register`, `grantAccessByEmail`, `addDiagnosis`, `buyPolicy`, `approveClaim`) is cryptographically signed by the user's wallet and verified on-chain.
- **Keccak-256 Hashing:** Ethereum addresses, block hashes, and transaction hashes use Keccak-256 for immutable auditability.
- **AES-256-GCM File Encryption:** Prescriptions and medical reports are encrypted in-browser via Web Crypto (`AES-256-GCM`) before pinning to **Pinata IPFS**, and decrypted automatically for authorized viewers.
- **IPFS Content Addressing (`SHA-256` CID):** Any modification to an uploaded report produces a different CID, guaranteeing tamper-proof document integrity.

---

## 🛠️ Tech Stack

- **Smart Contracts:** Solidity `0.8.24`, Hardhat, Ethers.js, Mocha &amp; Chai
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS
- **Web3:** Wagmi, Viem, MetaMask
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

### 4. Run Local Blockchain, Tests, Deploy &amp; Seed (250 Demo Users)
Start a local Hardhat node (Terminal 1 — configured with 300 accounts; `#0`–`#49` kept free for manual testing):
```bash
cd contracts
npx hardhat node
```

Run tests, deploy, and seed 100 Patients, 100 Doctors, 50 Insurance Providers &amp; 100 Policies (Terminal 2):
```bash
cd contracts
npx hardhat test
npx hardhat run scripts/deploy.js --network localhost
npx hardhat run scripts/seed.js --network localhost
```

### 5. Start the Web App (Terminal 3)
```bash
cd web
npm run dev
```
Open [http://localhost:3000](http://localhost:3000), connect MetaMask to **Hardhat Local (`127.0.0.1:8545`, Chain ID `31337`)**, and import test accounts `#0`–`#49` from Terminal 1.

---

## 🔮 Future Prospects

1. **Social / Email Embedded Wallets (Privy / Web3Auth)** and **ERC-4337 Gasless Transactions** so elderly and non-technical patients can log in without installing MetaMask.
2. **ERC-721 NFT Insurance Policies** to represent verifiable, unique policy ownership on-chain.
3. **ML-Based Premium Estimation** using patient age, medical history, and coverage preferences.
