// Zero-Trust End-to-End Encryption (E2EE) using Web Crypto API:
// 1. SHA-256 tamper-proof file integrity hash (bytes32)
// 2. Per-file random 256-bit AES-GCM Data Encryption Key (DEK)
// 3. Master Key derived from MetaMask personal_sign signature (PBKDF2)
// 4. RSA-OAEP (2048-bit) keypair with on-chain encrypted private key backup

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Computes a 0x-prefixed 32-byte SHA-256 hash for on-chain file integrity verification.
 */
export async function computeFileHash(
  buffer: ArrayBuffer,
): Promise<`0x${string}`> {
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return `0x${hex}`;
}

export function getSignaturePromptMessage(walletAddress: string): string {
  return `MediChain Zero-Trust Encryption Key Authorization\nWallet: ${walletAddress.toLowerCase()}\nVersion: v1`;
}

/**
 * Returns the session-cached Master Key for this wallet, or prompts MetaMask personal_sign once per tab session.
 */
export async function getOrSignMasterKey(
  walletAddress: string,
  signMessageAsync: (args: { message: string }) => Promise<string>,
): Promise<CryptoKey> {
  const cacheKey = `medichain_sig_v1_${walletAddress.toLowerCase()}`;
  let signature = sessionStorage.getItem(cacheKey);
  if (!signature) {
    signature = await signMessageAsync({
      message: getSignaturePromptMessage(walletAddress),
    });
    sessionStorage.setItem(cacheKey, signature);
  }
  return deriveMasterKeyFromSignature(signature, walletAddress);
}

/**
 * Derives a deterministic AES-256-GCM Master Key from a secret MetaMask personal_sign signature.
 */
export async function deriveMasterKeyFromSignature(
  signature: string,
  walletAddress: string,
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = encoder.encode(signature);
  const salt = encoder.encode(
    `medichain-e2ee-v1:${walletAddress.toLowerCase()}`,
  );

  const baseKey = await window.crypto.subtle.importKey(
    "raw",
    keyMaterial,
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: 100000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * Generates a fresh random 256-bit AES-GCM Data Encryption Key (DEK) per medical record.
 */
export async function generateFileKey(): Promise<CryptoKey> {
  return window.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
}

/**
 * Encrypts an ArrayBuffer with AES-GCM and prepends a 12-byte random IV.
 */
export async function encryptFile(
  buffer: ArrayBuffer,
  key: CryptoKey,
): Promise<ArrayBuffer> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    buffer,
  );

  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);

  return combined.buffer;
}

/**
 * Decrypts an ArrayBuffer that has a 12-byte IV prepended.
 */
export async function decryptFile(
  buffer: ArrayBuffer,
  key: CryptoKey,
): Promise<ArrayBuffer> {
  const iv = new Uint8Array(buffer.slice(0, 12));
  const ciphertext = buffer.slice(12);

  return window.crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
}

/**
 * Encrypts a per-file AES key with the owner's signature-derived Master Key.
 */
export async function wrapFileKeyWithMaster(
  fileKey: CryptoKey,
  masterKey: CryptoKey,
): Promise<string> {
  const rawKey = await window.crypto.subtle.exportKey("raw", fileKey);
  const encrypted = await encryptFile(rawKey, masterKey);
  return arrayBufferToBase64(encrypted);
}

/**
 * Decrypts a per-file AES key using the owner's signature-derived Master Key.
 */
export async function unwrapFileKeyWithMaster(
  wrappedBase64: string,
  masterKey: CryptoKey,
): Promise<CryptoKey> {
  const encryptedBuffer = base64ToArrayBuffer(wrappedBase64);
  const rawKey = await decryptFile(encryptedBuffer, masterKey);
  return window.crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
}

/**
 * Generates an RSA-OAEP (2048-bit) keypair for asymmetric key sharing (Doctors & Patients).
 */
export async function generateRsaKeyPair(): Promise<{
  publicKeyJson: string;
  privateKey: CryptoKey;
}> {
  const keyPair = await window.crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"],
  );

  const publicJwk = await window.crypto.subtle.exportKey(
    "jwk",
    keyPair.publicKey,
  );
  return {
    publicKeyJson: JSON.stringify(publicJwk),
    privateKey: keyPair.privateKey,
  };
}

/**
 * Encrypts the RSA private key with the user's Master Key, caches it in localStorage,
 * and returns the base64 ciphertext for cross-device on-chain backup.
 */
export async function encryptAndSavePrivateKey(
  walletAddress: string,
  privateKey: CryptoKey,
  masterKey: CryptoKey,
): Promise<string> {
  const jwk = await window.crypto.subtle.exportKey("jwk", privateKey);
  const encoded = new TextEncoder().encode(JSON.stringify(jwk));
  const encrypted = await encryptFile(encoded.buffer, masterKey);
  const base64 = arrayBufferToBase64(encrypted);
  localStorage.setItem(
    `medichain_rsa_priv_${walletAddress.toLowerCase()}`,
    base64,
  );
  return base64;
}

/**
 * Loads the RSA private key from localStorage, or restores it from the on-chain
 * encryptedPrivateKeys backup if switching devices/browsers.
 */
export async function loadRsaPrivateKey(
  walletAddress: string,
  masterKey: CryptoKey,
  onChainEncryptedPrivateKey?: string,
): Promise<CryptoKey | null> {
  const storageKey = `medichain_rsa_priv_${walletAddress.toLowerCase()}`;
  let stored = localStorage.getItem(storageKey);

  if (!stored && onChainEncryptedPrivateKey) {
    stored = onChainEncryptedPrivateKey;
    localStorage.setItem(storageKey, stored);
  }

  if (!stored) return null;

  const encryptedBuffer = base64ToArrayBuffer(stored);
  const decrypted = await decryptFile(encryptedBuffer, masterKey);
  const jwk = JSON.parse(new TextDecoder().decode(decrypted)) as JsonWebKey;

  return window.crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["decrypt"],
  );
}

/**
 * Wraps (encrypts) a per-file AES key with a recipient's on-chain RSA-OAEP public key.
 */
export async function wrapFileKeyWithRsa(
  fileKey: CryptoKey,
  recipientPublicKeyJson: string,
): Promise<string> {
  const jwk = JSON.parse(recipientPublicKeyJson) as JsonWebKey;
  const publicKey = await window.crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["encrypt"],
  );

  const rawKey = await window.crypto.subtle.exportKey("raw", fileKey);
  const encrypted = await window.crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    publicKey,
    rawKey,
  );
  return arrayBufferToBase64(encrypted);
}

/**
 * Unwraps (decrypts) an RSA-OAEP wrapped AES file key using the recipient's private key.
 */
export async function unwrapFileKeyWithRsa(
  encryptedKeyBase64: string,
  privateKey: CryptoKey,
): Promise<CryptoKey> {
  const encryptedBuffer = base64ToArrayBuffer(encryptedKeyBase64);
  const rawKey = await window.crypto.subtle.decrypt(
    { name: "RSA-OAEP" },
    privateKey,
    encryptedBuffer,
  );

  return window.crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
}
