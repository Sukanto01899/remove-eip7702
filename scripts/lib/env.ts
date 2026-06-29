import { fail } from "./ui.js";

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    fail(`Missing required env var: ${name}`);
    console.error("Did you copy .env.example to .env and fill it in?");
    process.exit(1);
  }
  return value;
}

export function assertPrivateKey(name: string, value: string): `0x${string}` {
  if (!/^0x[a-fA-F0-9]{64}$/.test(value)) {
    fail(`${name} must be a 0x-prefixed 64-character hex private key.`);
    process.exit(1);
  }
  return value as `0x${string}`;
}
