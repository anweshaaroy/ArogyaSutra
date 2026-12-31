function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(patientWallet: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const seed = encoder.encode(`${patientWallet.toLowerCase()}:arogyasutra-rx-v1`);
  const hash = await crypto.subtle.digest("SHA-256", seed);
  return crypto.subtle.importKey("raw", hash, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

/**
 * Encrypts a medical prescription/report in-browser using AES-256-GCM
 * before uploading to IPFS.
 */
export async function encryptMedicalFile(
  file: File,
  patientWallet: string,
): Promise<File> {
  const key = await deriveAesKey(patientWallet);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const buffer = await file.arrayBuffer();
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    buffer,
  );

  const envelope = JSON.stringify({
    encrypted: true,
    alg: "AES-256-GCM",
    name: file.name,
    type: file.type || "application/octet-stream",
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(ciphertext)),
  });

  return new File([envelope], `${file.name}.enc.json`, {
    type: "application/json",
  });
}

/**
 * Fetches a file from IPFS and decrypts it in-browser if encrypted with AES-256-GCM.
 */
export async function openDecryptedMedicalFile(
  gatewayUrl: string,
  patientWallet: string,
): Promise<void> {
  const res = await fetch(gatewayUrl);
  if (!res.ok) {
    throw new Error("Could not fetch medical report from IPFS.");
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json") || contentType.includes("text/plain")) {
    const text = await res.text();
    try {
      const parsed = JSON.parse(text) as {
        encrypted?: boolean;
        type?: string;
        iv?: string;
        data?: string;
      };
      if (parsed.encrypted && parsed.iv && parsed.data) {
        const key = await deriveAesKey(patientWallet);
        const iv = new Uint8Array(fromBase64(parsed.iv));
        const cipherBytes = new Uint8Array(fromBase64(parsed.data));
        const plainBuffer = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv },
          key,
          cipherBytes,
        );
        const blob = new Blob([plainBuffer], {
          type: parsed.type || "application/octet-stream",
        });
        const objectUrl = URL.createObjectURL(blob);
        window.open(objectUrl, "_blank", "noopener,noreferrer");
        return;
      }
    } catch {
      // Fall through to opening the raw gateway URL for non-encrypted files
    }
  }

  window.open(gatewayUrl, "_blank", "noopener,noreferrer");
}
