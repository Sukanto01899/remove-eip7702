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
import { dim, fail, label, link, startSpinner, success, warn } from "./lib/ui.js";

async function main() {
  const delegatedKey = assertPrivateKey(
    "DELEGATED_WALLET_PRIVATE_KEY",
    requireEnv("DELEGATED_WALLET_PRIVATE_KEY"),
  );
  const delegatedAccount = privateKeyToAccount(delegatedKey);

  console.log(`${label("Network:")} ${CHAIN.name}`);
  console.log(`${label("Wallet:")}  ${delegatedAccount.address}`);
  console.log(dim(link(explorerAddressUrl(delegatedAccount.address))));

  const spinner = startSpinner("Checking on-chain delegation status…");
  const bytecode = await publicClient.getCode({ address: delegatedAccount.address });
  spinner.stop();

  const delegateAddress = parseDelegation(bytecode);

  if (!delegateAddress) {
    success("No active EIP-7702 delegation found. This wallet is clean.");
    return;
  }

  warn("Active EIP-7702 delegation found.");
  console.log(`This wallet's code is delegated to: ${label(delegateAddress)}`);
  console.log(`\nRun ${label("npm run remove")} to revoke it.`);
}

main().catch((err) => {
  fail(`Failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
