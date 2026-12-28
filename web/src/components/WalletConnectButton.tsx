"use client";

import { AlertTriangle, Check, Copy } from "lucide-react";
import { useState } from "react";
import {
  useAccount,
  useChainId,
  useConnect,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import { metaMask } from "wagmi/connectors";
import { ACTIVE_CHAIN } from "@/lib/contract";
import { useIsMounted } from "@/lib/useIsMounted";

export function WalletConnectButton() {
  const mounted = useIsMounted();
  const [copied, setCopied] = useState(false);
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connect, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const handleCopy = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!mounted) {
    return (
      <button
        type="button"
        className="bg-cyan-600/50 text-white px-4 py-2 rounded-lg opacity-0 pointer-events-none font-medium"
      >
        Connect Wallet
      </button>
    );
  }

  if (isConnected) {
    const isWrongNetwork = chainId !== ACTIVE_CHAIN.id;

    return (
      <div className="flex items-center gap-2 sm:gap-3">
        {isWrongNetwork && (
          <button
            type="button"
            disabled={isSwitching}
            onClick={() => switchChain({ chainId: ACTIVE_CHAIN.id })}
            className="flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-400 px-3 py-1.5 rounded-lg transition-colors text-xs sm:text-sm font-medium"
          >
            <AlertTriangle size={14} />
            <span>
              {isSwitching
                ? "Switching..."
                : `Switch to ${ACTIVE_CHAIN.name}`}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={handleCopy}
          title="Click to copy your full wallet address"
          className="flex items-center gap-1.5 text-xs sm:text-sm font-mono bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 px-3 py-1.5 rounded-lg shadow-sm transition-colors"
        >
          <span>
            {copied
              ? "Copied!"
              : `${address?.slice(0, 6)}...${address?.slice(-4)}`}
          </span>
          {copied ? (
            <Check size={13} className="text-emerald-400" />
          ) : (
            <Copy size={13} className="text-zinc-400" />
          )}
        </button>
        <button
          type="button"
          onClick={() => disconnect()}
          className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 hover:text-white px-3 sm:px-4 py-1.5 rounded-lg transition-colors text-xs sm:text-sm font-medium"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={isConnecting}
      onClick={() => connect({ connector: metaMask() })}
      className="bg-cyan-600 hover:bg-cyan-500 disabled:bg-cyan-800 text-white px-5 py-2 rounded-lg transition-colors font-medium shadow-lg shadow-cyan-900/20"
    >
      {isConnecting ? "Connecting..." : "Connect Wallet"}
    </button>
  );
}
