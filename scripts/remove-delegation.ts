/**
 * Removes a malicious/unwanted EIP-7702 delegation.
 *
 * If the delegated wallet already has enough gas, it pays for and broadcasts
 * its own removal transaction — simplest path, no relayer needed.
 *
 * If it doesn't, RELAYER_PRIVATE_KEY (a separate, funded wallet) pays and
 * broadcasts instead, signed locally with the delegated wallet's authorization.
 * Either way DELEGATED_WALLET_PRIVATE_KEY never leaves this process.
 *
 * Usage: npm run remove
 */
import { createWalletClient, formatEther, zeroAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { signAuthorization } from "viem/actions";
import { requireEnv, assertPrivateKey } from "./lib/env.js";
import { CHAIN, publicClient, rpcTransport, explorerTxUrl } from "./lib/client.js";
import { parseDelegation } from "./lib/eip7702.js";
import { dim, fail, info, label, link, startSpinner, success, warn } from "./lib/ui.js";

/**
 * Some RPCs' eth_estimateGas underestimates EIP-7702 transactions — it
 * doesn't always account for the authorization tuple's intrinsic gas cost
 * (PER_EMPTY_ACCOUNT_COST / PER_AUTH_BASE_COST). 100,000 is comfortably
 * above the 46,000 floor we've observed; used only when estimation fails
 * or comes back lower than this.
 */
const GAS_FLOOR = 100_000n;

async function main() {
  const delegatedKey = assertPrivateKey(
    "DELEGATED_WALLET_PRIVATE_KEY",
    requireEnv("DELEGATED_WALLET_PRIVATE_KEY"),
  );
  const delegatedAccount = privateKeyToAccount(delegatedKey);

  const rawRelayerKey = process.env.RELAYER_PRIVATE_KEY;
  const relayerAccount = rawRelayerKey
    ? privateKeyToAccount(assertPrivateKey("RELAYER_PRIVATE_KEY", rawRelayerKey))
    : undefined;

  console.log(`${label("Network:")} ${CHAIN.name}`);
  console.log(`${label("Wallet:")}  ${delegatedAccount.address} ${dim("(being rescued)")}`);
  if (relayerAccount) {
    console.log(`${label("Relayer:")} ${relayerAccount.address} ${dim("(fallback gas payer)")}`);
  }

  let spinner = startSpinner("Checking on-chain delegation status…");
  const bytecode = await publicClient.getCode({ address: delegatedAccount.address });
  spinner.stop();

  if (!parseDelegation(bytecode)) {
    success("No active EIP-7702 delegation found on this address. Nothing to remove.");
    return;
  }
  warn(`Active delegation found: ${bytecode}`);

  // Figure out the real cost instead of guessing a flat ETH amount — gas
  // price varies enormously between chains (and over time on the same chain).
  const gasPrice = await publicClient.getGasPrice();
  const estimatedCostWei = GAS_FLOOR * gasPrice * 2n; // 2x buffer for price drift between now and broadcast
  const costLabel = `~${formatEther(estimatedCostWei)} ${CHAIN.nativeCurrency.symbol}`;
  console.log(dim(`Estimated cost to remove: ${costLabel}`));

  const delegatedBalance = await publicClient.getBalance({ address: delegatedAccount.address });
  const canSelfPay = delegatedBalance >= estimatedCostWei;

  let senderAccount;
  if (canSelfPay) {
    info("Delegated wallet has enough gas — it will pay for its own removal transaction.");
    senderAccount = delegatedAccount;
  } else if (relayerAccount) {
    const relayerBalance = await publicClient.getBalance({ address: relayerAccount.address });
    if (relayerBalance < estimatedCostWei) {
      fail(`Relayer wallet doesn't have enough gas on this network either (needs ${costLabel}). Fund it first.`);
      process.exit(1);
    }
    info("Delegated wallet doesn't have enough gas — the relayer wallet will pay instead.");
    senderAccount = relayerAccount;
  } else {
    fail(
      `Delegated wallet doesn't have enough gas (needs ${costLabel}), and RELAYER_PRIVATE_KEY isn't set in .env. Either fund the delegated wallet a little, or set RELAYER_PRIVATE_KEY to a separate funded wallet.`,
    );
    process.exit(1);
  }

  const isSelfSponsored = senderAccount.address.toLowerCase() === delegatedAccount.address.toLowerCase();

  const delegatedNonce = await publicClient.getTransactionCount({
    address: delegatedAccount.address,
  });
  // When the sender IS the delegated wallet, the outer transaction consumes
  // the current nonce first, so the authorization must target nonce + 1 —
  // otherwise it's silently skipped (the tx still succeeds, but does nothing).
  const authorizationNonce = isSelfSponsored ? delegatedNonce + 1 : delegatedNonce;

  const delegatedWalletClient = createWalletClient({
    account: delegatedAccount,
    chain: CHAIN,
    transport: rpcTransport,
  });

  info("\nSigning revoke authorization locally (private key never leaves this machine)…");
  const authorization = await signAuthorization(delegatedWalletClient, {
    contractAddress: zeroAddress,
    chainId: CHAIN.id,
    nonce: authorizationNonce,
  });

  const senderWalletClient = createWalletClient({
    account: senderAccount,
    chain: CHAIN,
    transport: rpcTransport,
  });

  let gasLimit = GAS_FLOOR;
  try {
    const estimated = await publicClient.estimateGas({
      account: senderAccount,
      to: delegatedAccount.address,
      authorizationList: [authorization],
    });
    const buffered = estimated + estimated / 5n; // +20% safety margin
    gasLimit = buffered > GAS_FLOOR ? buffered : GAS_FLOOR;
  } catch {
    // Estimation failed outright on this RPC — the floor is already proven sufficient.
  }

  info("Broadcasting the removal transaction…");
  const hash = await senderWalletClient.sendTransaction({
    to: delegatedAccount.address,
    authorizationList: [authorization],
    gas: gasLimit,
  });

  console.log(`${label("Transaction:")} ${hash}`);
  spinner = startSpinner("Waiting for confirmation…");
  await publicClient.waitForTransactionReceipt({ hash });
  spinner.stop();

  // Some public, load-balanced RPCs are eventually-consistent — the node that
  // answers this read may briefly lag behind the one that confirmed the
  // receipt. Retry a few times before concluding it actually failed.
  let stillDelegated = true;
  for (let attempt = 0; attempt < 5; attempt++) {
    const newBytecode = await publicClient.getCode({ address: delegatedAccount.address });
    stillDelegated = !!parseDelegation(newBytecode);
    if (!stillDelegated) break;
    if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  if (stillDelegated) {
    fail("Transaction confirmed, but the delegation still appears active. Please check manually.");
    process.exit(1);
  }

  success("Delegation removed successfully.");
  console.log(link(explorerTxUrl(hash)));
}

main().catch((err) => {
  fail(`Failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
