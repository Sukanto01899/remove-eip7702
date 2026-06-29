/**
 * Removes a malicious/unwanted EIP-7702 delegation on Base.
 *
 * Run this on your own machine only. DELEGATED_WALLET_PRIVATE_KEY never
 * leaves this process — it is used locally to sign the revoke authorization,
 * which is then handed to the relayer to broadcast and pay gas for. No ETH
 * is ever sent to the delegated wallet, so there is nothing for a sweeper
 * bot watching that address to steal.
 *
 * Usage: npm run remove
 */
import { createWalletClient, http, zeroAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { signAuthorization } from "viem/actions";
import { requireEnv, assertPrivateKey } from "./lib/env.js";
import { CHAIN, RPC_URL, publicClient, explorerTxUrl } from "./lib/client.js";
import { parseDelegation } from "./lib/eip7702.js";

async function main() {
  const relayerKey = assertPrivateKey("RELAYER_PRIVATE_KEY", requireEnv("RELAYER_PRIVATE_KEY"));
  const delegatedKey = assertPrivateKey(
    "DELEGATED_WALLET_PRIVATE_KEY",
    requireEnv("DELEGATED_WALLET_PRIVATE_KEY"),
  );

  const relayerAccount = privateKeyToAccount(relayerKey);
  const delegatedAccount = privateKeyToAccount(delegatedKey);

  console.log(`Network: ${CHAIN.name}`);
  console.log(`Relayer wallet (pays gas):        ${relayerAccount.address}`);
  console.log(`Delegated wallet (being rescued): ${delegatedAccount.address}`);

  const bytecode = await publicClient.getCode({ address: delegatedAccount.address });
  if (!parseDelegation(bytecode)) {
    console.log("\nNo active EIP-7702 delegation found on this address. Nothing to remove.");
    return;
  }
  console.log(`\nActive delegation found: ${bytecode}`);

  const relayerBalance = await publicClient.getBalance({ address: relayerAccount.address });
  if (relayerBalance === 0n) {
    console.error("\nRelayer wallet has 0 ETH on this network — it can't pay gas. Fund it first.");
    process.exit(1);
  }

  const delegatedNonce = await publicClient.getTransactionCount({
    address: delegatedAccount.address,
  });

  const delegatedWalletClient = createWalletClient({
    account: delegatedAccount,
    chain: CHAIN,
    transport: http(RPC_URL),
  });

  console.log("\nSigning revoke authorization locally (private key never leaves this machine)…");
  const authorization = await signAuthorization(delegatedWalletClient, {
    contractAddress: zeroAddress,
    chainId: CHAIN.id,
    nonce: delegatedNonce,
  });

  const relayerWalletClient = createWalletClient({
    account: relayerAccount,
    chain: CHAIN,
    transport: http(RPC_URL),
  });

  console.log("Relayer broadcasting the removal transaction (paying gas itself)…");
  const hash = await relayerWalletClient.sendTransaction({
    to: delegatedAccount.address,
    authorizationList: [authorization],
  });

  console.log(`\nTransaction sent: ${hash}`);
  console.log("Waiting for confirmation…");
  await publicClient.waitForTransactionReceipt({ hash });

  const newBytecode = await publicClient.getCode({ address: delegatedAccount.address });
  if (parseDelegation(newBytecode)) {
    console.error(
      "\nTransaction confirmed, but the delegation still appears active. Please check manually.",
    );
    process.exit(1);
  }

  console.log("\n✅ Delegation removed successfully.");
  console.log(explorerTxUrl(hash));
}

main().catch((err) => {
  console.error("\nFailed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
