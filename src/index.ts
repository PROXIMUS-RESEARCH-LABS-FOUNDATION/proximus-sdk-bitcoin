// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 PROXIMUS Research Labs Foundation
export * from "./core.js";
export * from "./payment.js";
import { base64Bytes, createClient, integer, oneOf, ProximusError, reviewAndExecute, text, validateAction, type ClientOptions, type RequestOptions, type Reviewer, type ReviewAction } from "./core.js";
export const WALLET_TYPES = ["legacy", "nested-segwit", "native-segwit", "taproot"] as const;
export type WalletType = typeof WALLET_TYPES[number];
export type BitcoinNetwork = "mainnet" | "testnet" | "signet" | "regtest";
const purposes = { legacy: 44, "nested-segwit": 49, "native-segwit": 84, taproot: 86 } as const;
export function derivationPath(type: WalletType, network: BitcoinNetwork, account = 0): string {
  oneOf(type, WALLET_TYPES, "wallet type"); oneOf(network, ["mainnet", "testnet", "signet", "regtest"], "Bitcoin network");
  if (!Number.isSafeInteger(account) || account < 0 || account >= 0x80000000) throw new ProximusError("Invalid account index.", "VALIDATION");
  return `m/${purposes[type]}'/${network === "mainnet" ? 0 : 1}'/${account}'`;
}
export interface BitcoinPayment {
  requestId: string; origin: string; network: BitcoinNetwork; walletType: WalletType;
  account: string; psbt: string;
  /** Caller-decoded outputs. Alpha does not verify they match PSBT contents. */
  outputs: { address: string; satoshis: string | bigint }[];
}
export function bitcoinAction(input: BitcoinPayment): ReviewAction {
  oneOf(input.network, ["mainnet", "testnet", "signet", "regtest"], "Bitcoin network");
  oneOf(input.walletType, WALLET_TYPES, "wallet type");
  const bytes = base64Bytes(input.psbt, "PSBT");
  if (bytes.length < 6 || ![0x70, 0x73, 0x62, 0x74, 0xff].every((b, i) => bytes[i] === b)) throw new ProximusError("Expected a base64 PSBT envelope.", "VALIDATION");
  if (!Array.isArray(input.outputs) || !input.outputs.length || input.outputs.length > 256) throw new ProximusError("Provide 1-256 decoded outputs.", "VALIDATION");
  const outputs = input.outputs.map(o => ({ address: text(o.address, "output address"), satoshis: integer(o.satoshis, "satoshis", 2100000000000000n) }));
  if (outputs.reduce((sum, o) => sum + BigInt(o.satoshis), 0n) > 2100000000000000n) throw new ProximusError("Outputs exceed Bitcoin supply.", "VALIDATION");
  return validateAction({ request_id: input.requestId, origin: input.origin, network: "bitcoin", action_type: "wallet_signature", account: input.account, payload: { psbt: input.psbt, outputs }, context: { bitcoin_network: input.network, wallet_type: input.walletType, adapter_version: "0.2.0-alpha.4" } });
}
/** Use an authenticated backend reviewer in apps. The signer must decode and verify the PSBT itself. */
export function reviewAndSignPsbt<T>(input: BitcoinPayment, reviewer: Reviewer, sign: (psbt: string) => Promise<T>, options?: RequestOptions) {
  return reviewAndExecute(bitcoinAction(input), reviewer, action => sign(action.payload.psbt as string), options);
}
export function createBitcoinClient(options: ClientOptions) {
  const client = createClient(options);
  return Object.freeze({ ...client, reviewPayment: (input: BitcoinPayment, opts?: RequestOptions) => client.review(bitcoinAction(input), opts) });
}
