/**
 * Read-only check: does this wallet have an active EIP-7702 delegation?
 * Safe to run any time — makes no transactions, costs no gas.
 *
 * Usage: npm run check
 */
import { privateKeyToAccount } from "viem/accounts";
import { requireEnv, assertPrivateKey } from "./lib/env.js";
import { CHAIN, publicClient, explorerAddressUrl } from "./lib/client.js";
import { parseDelegation } from "./lib/eip7702.js";

async function main() {
  const delegatedKey = assertPrivateKey(
    "DELEGATED_WALLET_PRIVATE_KEY",
    requireEnv("DELEGATED_WALLET_PRIVATE_KEY"),
  );
  const delegatedAccount = privateKeyToAccount(delegatedKey);

  console.log(`Network: ${CHAIN.name}`);
  console.log(`Wallet:  ${delegatedAccount.address}`);
  console.log(explorerAddressUrl(delegatedAccount.address));

  const bytecode = await publicClient.getCode({ address: delegatedAccount.address });
  const delegateAddress = parseDelegation(bytecode);

  if (!delegateAddress) {
    console.log("\n✅ No active EIP-7702 delegation found. This wallet is clean.");
    return;
  }

  console.log("\n⚠️  Active EIP-7702 delegation found.");
  console.log(`This wallet's code is delegated to: ${delegateAddress}`);
  console.log("\nRun `npm run remove` to revoke it.");
}

main().catch((err) => {
  console.error("\nFailed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
