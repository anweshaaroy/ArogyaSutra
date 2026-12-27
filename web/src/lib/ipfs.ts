/**
 * Utility to interact with IPFS.
 * Uploads go through our local Next.js API route to protect the Pinata JWT.
 */

export async function uploadToIPFS(blob: Blob): Promise<string> {
  const formData = new FormData();
  formData.append("file", blob);

  const response = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || "Failed to upload to IPFS");
  }

  const data = await response.json();
  return data.cid;
}

export async function fetchFromIPFS(cid: string): Promise<ArrayBuffer> {
  const gateway =
    process.env.NEXT_PUBLIC_IPFS_GATEWAY ||
    "https://gateway.pinata.cloud/ipfs/";
  const response = await fetch(`${gateway}${cid}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch from IPFS: ${response.statusText}`);
  }

  return response.arrayBuffer();
}
