import { createPublicClient, http, type Chain } from "viem";
import {
  arbitrum,
  arbitrumSepolia,
  avalanche,
  avalancheFuji,
  base,
  baseSepolia,
  bsc,
  bscTestnet,
  mainnet,
  monad,
  monadTestnet,
  optimism,
  optimismSepolia,
  polygon,
  polygonAmoy,
  sepolia,
} from "viem/chains";
import { warn } from "./ui.js";

const CHAINS: Record<string, Chain> = {
  base,
  baseSepolia,
  ethereum: mainnet,
  sepolia,
  arbitrum,
  arbitrumSepolia,
  optimism,
  optimismSepolia,
  polygon,
  polygonAmoy,
  avalanche,
  avalancheFuji,
  bsc,
  bscTestnet,
  monad,
  monadTestnet,
};

const chainKey = process.env.CHAIN && CHAINS[process.env.CHAIN] ? process.env.CHAIN : "base";
if (process.env.CHAIN && !CHAINS[process.env.CHAIN]) {
  warn(
    `Unknown CHAIN "${process.env.CHAIN}". Supported: ${Object.keys(CHAINS).join(", ")}. Falling back to "base".`,
  );
}

// Some chains' built-in default RPC (from viem/chains) has proven flaky in
// practice — fall back to a more reliable free public endpoint for those,
// unless the user already set their own RPC_URL.
const DEFAULT_RPC_OVERRIDES: Record<string, string> = {
  ethereum: "https://ethereum-rpc.publicnode.com",
};

export const CHAIN = CHAINS[chainKey];
export const RPC_URL = process.env.RPC_URL || DEFAULT_RPC_OVERRIDES[chainKey] || undefined;

// Give requests a reasonable amount of time and retry automatically rather
// than failing on the first hiccup — but don't let a dead endpoint hang for
// minutes; fail at a predictable ~45s worst case instead.
export const rpcTransport = http(RPC_URL, { timeout: 15_000, retryCount: 3, retryDelay: 1_000 });

export const publicClient = createPublicClient({ chain: CHAIN, transport: rpcTransport });

function explorerRoot(): string {
  return CHAIN.blockExplorers?.default.url ?? "";
}

export function explorerTxUrl(hash: string): string {
  const root = explorerRoot();
  return root ? `${root}/tx/${hash}` : hash;
}

export function explorerAddressUrl(address: string): string {
  const root = explorerRoot();
  return root ? `${root}/address/${address}` : address;
}
