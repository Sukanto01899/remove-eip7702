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
  console.error(
    `Unknown CHAIN "${process.env.CHAIN}". Supported: ${Object.keys(CHAINS).join(", ")}. Falling back to "base".`,
  );
}

export const CHAIN = CHAINS[chainKey];
export const RPC_URL = process.env.RPC_URL || undefined;

export const publicClient = createPublicClient({ chain: CHAIN, transport: http(RPC_URL) });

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
