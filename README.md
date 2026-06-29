# remove-eip7702

A local command-line tool to check for, and remove, malicious **EIP-7702 account delegations**. Defaults to Base mainnet, but also works on Ethereum, Arbitrum, Optimism, Polygon, Avalanche, BNB Smart Chain, and Monad (plus their testnets). Built for people whose wallet may have been compromised by a phishing site or drainer that delegated their EOA to a malicious contract.

No website, no browser extension, no third party ever sees your private key. Everything runs on your own machine.

## Why this exists

[EIP-7702](https://eips.ethereum.org/EIPS/eip-7702) lets a normal wallet ("EOA") temporarily attach smart-contract code to itself. Phishing sites and drainers abuse this to gain control of a wallet. Browser wallets (MetaMask, Coinbase Wallet, Rabby, etc.) deliberately do **not** let any website sign or remove this delegation for security reasons — it can only be done with direct access to the private key. That's what this tool does, safely, on your own computer.

## How it works

You always need the **delegated wallet** — the compromised wallet you're trying to rescue. Its private key is used **only locally** to sign a "remove delegation" authorization. This key is never sent anywhere.

Who pays the gas depends on its balance:

- **If the delegated wallet still has a little native token in it**, it just pays for and broadcasts its own removal transaction. Simplest path, no other wallet needed.
- **If it's empty** (fully drained), you need a separate **relayer wallet** — a funded wallet that pays the gas fee and broadcasts the removal transaction instead. Since it's a different account from the delegated wallet, **no funds are ever sent to the compromised wallet** — so there's nothing for an attacker's bot to steal.
- If the delegated wallet is empty and no relayer wallet is configured, the tool tells you exactly that instead of failing silently.

## Prerequisites: Node.js

This tool needs **Node.js v20.6 or higher** (v22 LTS or later recommended).

**1. Check if you already have it:**
```
node -v
```
- If you see a version number like `v22.x.x` (and it's v20.6 or higher), you're good — skip to Setup below.
- If you see an error like "command not found" or "node is not recognized", Node.js isn't installed yet.
- If the version shown is lower than `v20.6.0`, you need to update it.

**2. If it's not installed (or too old), download it here:**
👉 https://nodejs.org/ — download the **LTS** version for your operating system and run the installer (just click through with the default options).

**3. Check again to confirm it worked:**

Close and reopen your terminal, then run:
```
node -v
```
You should now see a version number (e.g. `v22.14.0`). If you still get an error, restart your computer and try again.

## Setup

1. Clone this repo and install dependencies:
   ```
   git clone <this-repo-url>
   cd remove-eip7702
   npm install
   ```

2. Copy the env template and fill it in:
   ```
   cp .env.example .env
   ```
   Open `.env` and set:
   - `DELEGATED_WALLET_PRIVATE_KEY` — the compromised wallet's private key.
   - `RELAYER_PRIVATE_KEY` — *optional.* Only needed if the delegated wallet is fully drained. If set, it's a separate wallet you fund with a small amount of native token, used only as a fallback gas payer.
   - `CHAIN` — which network to use. Defaults to `base` (Base mainnet) if left unset. Also supports Ethereum, Arbitrum, Optimism, Polygon, Avalanche, BNB Smart Chain, Monad, and their testnets — see `.env.example` for the full list of values. Try a testnet first if you're unsure.

   `.env` is gitignored — it will never be committed.

## Usage

**Check first** (read-only, no gas, no transaction):
```
npm run check
```
Tells you whether the delegated wallet currently has an active EIP-7702 delegation, and if so, which contract it points to.

**Remove it** (sends one real transaction):
```
npm run remove
```
Signs the removal locally with the delegated wallet's key. If the delegated wallet has enough gas, it broadcasts and pays for the transaction itself; otherwise the relayer wallet does instead. Waits for confirmation and verifies on-chain that the delegation is actually gone.

## Safety notes

- Try it on a testnet (`CHAIN=baseSepolia`, `sepolia`, or `arbitrumSepolia`) first if you're unsure.
- Whichever wallet ends up paying only ever needs a tiny amount of native token (enough for one simple transaction's gas).
- Never share your `.env` file or paste these private keys into any website or chat.
