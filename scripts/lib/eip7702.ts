import type { Hex } from "viem";

const DELEGATION_PREFIX = "0xef0100";
const DELEGATION_BYTECODE_LENGTH = 48; // "0x" + 3-byte prefix + 20-byte address, in hex chars

/** Returns the delegate contract address if the bytecode is an EIP-7702 delegation marker, else null. */
export function parseDelegation(bytecode: Hex | undefined): `0x${string}` | null {
  if (!bytecode) return null;
  const lower = bytecode.toLowerCase();
  if (!lower.startsWith(DELEGATION_PREFIX) || lower.length !== DELEGATION_BYTECODE_LENGTH) {
    return null;
  }
  return `0x${lower.slice(DELEGATION_PREFIX.length)}` as `0x${string}`;
}
