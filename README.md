# Proximus Bitcoin SDK

`@proximus/sdk-bitcoin` - `0.2.0-alpha.1`

API-first integration foundation from PROXIMUS Research Labs Foundation. Use the hosted API or a gateway on your own infrastructure. This is an unaudited alpha, not a complete wallet, payment processor or security engine.

## Current SDK and hosted platform scope

Reviewed 2026-12-03 against the alpha source and hosted documentation. PSBT envelopes and wallet metadata with guarded signing callbacks. Complete PSBT parsing, UTXO validation, fee checks and output binding remain responsibilities of the Bitcoin integration.

Agent wallet custody, the eligible $50/action automatic spending allowance, manual EVM bridging, workspace RPC overrides, protocol inventory and isolated contract tests are hosted dashboard workflows. They are not additional methods in this package. A dashboard session route is not an API-key SDK endpoint. API clients continue to use the documented review and monitoring contract at `https://api.proximus.sh`.

Use [SDK capabilities](https://www.proximus.sh/documentation/sdk-capabilities) for the language and feature matrix, [this SDK's guide](https://www.proximus.sh/documentation/sdk-bitcoin) for request examples and [SDK installation](https://www.proximus.sh/documentation/sdk-installation) for local alpha downloads. Registry publication is pending. Compare downloaded archives with the release [SHA256SUMS](https://www.proximus.sh/sdk/SHA256SUMS) before installation.

For hosted workflows, see [testing tutorials](https://www.proximus.sh/documentation/testing-tutorial), [protocol testing](https://www.proximus.sh/documentation/protocol-testing), [interactive maps](https://www.proximus.sh/documentation/test-maps), [Agent wallets](https://www.proximus.sh/documentation/agent-wallets) and [RPC settings](https://www.proximus.sh/documentation/environment-variables).

## Install

These packages are not on npm yet. Build this checkout and install its tarball:

```sh
npm install
npm run build
npm pack
# In your application:
npm install /path/to/proximus-sdk-bitcoin-0.2.0-alpha.1.tgz
```

The website's dashboard SDK guide also offers locally built tarballs. No production keys or database credentials belong in this repository.

## Server quickstart

```js
import { createBitcoinClient, requireAllow } from "@proximus/sdk-bitcoin";

const client = createBitcoinClient({
  apiKey: process.env.PROXIMUS_API_KEY,
  baseUrl: process.env.PROXIMUS_BASE_URL,
});
const review = await client.reviewPayment({
  requestId: "btc_order_123_review_1",
  origin: "https://wallet.example",
  network: "mainnet",
  walletType: "taproot",
  account: "your-public-account-reference",
  psbt: process.env.UNSIGNED_PSBT_BASE64,
  outputs: [{ address: process.env.RECIPIENT_ADDRESS, satoshis: "10000" }],
});
requireAllow(review); // Throws on challenge/block. Errors also pause execution.
console.log(review.verdict);
```

## Wallet families

| SDK value | Script family | Purpose |
| --- | --- | --- |
| `legacy` | P2PKH | 44 |
| `nested-segwit` | P2SH-P2WPKH | 49 |
| `native-segwit` | P2WPKH | 84 |
| `taproot` | P2TR | 86 |

`derivationPath(type, network, account)` returns the account path. The SDK does not derive private keys or create a wallet. Mainnet, testnet, signet and regtest are explicit metadata. These four single-key address families do not cover every wallet or multisig script.

Use `bitcoinAction(input)` to build a review envelope. In a frontend, `reviewAndSignPsbt(input, reviewer, signPsbt)` calls your existing wallet only after allow. The reviewer is your authenticated backend, not a browser client holding a Proximus key.

The alpha checks base64 encoding and PSBT magic only. It does NOT fully parse a PSBT, verify address checksums/network, bind supplied output metadata to the PSBT, resolve UTXOs, estimate fees or validate scripts. Your wallet/backend must perform those checks. PSBT v0/v2 parsing and vendor/hardware adapters are follow-up work. Do not treat caller-supplied outputs as verified evidence.

Standards: [BIP 44](https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki), [49](https://github.com/bitcoin/bips/blob/master/bip-0049.mediawiki), [84](https://github.com/bitcoin/bips/blob/master/bip-0084.mediawiki), [86](https://github.com/bitcoin/bips/blob/master/bip-0086.mediawiki), [174](https://github.com/bitcoin/bips/blob/master/bip-0174.mediawiki).

## Shared configuration and errors

- `apiKey`: scoped server-side API key. `review:write` for review submission, `reviews:read` for retrieval; monitoring additionally needs `monitor:write` and a linked integration.
- `baseUrl`: defaults to `https://api.proximus.sh`. Set your own HTTPS gateway URL for self-hosting. Loopback HTTP is allowed locally. A base path such as `https://app.example/security` is supported when your proxy mounts the contract there. The SDK does not follow redirects or send browser cookies.
- `fetch`: optional compatible implementation for your runtime. `timeoutMs`: default 15000, maximum 120000. Pass `{ signal }` to each request.
- Supply an immutable `requestId`. Reuse it with the identical body for retries. The SDK never retries or charges automatically. `requestId()` generates a secure UUID where `crypto.randomUUID` is available.
- `ProximusError` exposes `code`, `status` and `retryAfter`; it never includes your secret key or raw error response. 401/403 require configuration fixes, 402 is a hosted credit limit, 409 is a conflict/in-progress request, 429 is a rate limit and 503 is unavailable analysis. First retrieve uncertain reviews before deciding to submit another ID.
- `client.getReview(requestId)` returns the backend's stored review record. Hosted and reference-gateway storage shapes may differ; use the submitted review response for immediate execution gating.
- `reviewAndExecute` and wallet/payment guards call execution only on a valid matching allow response. Execution callbacks can still be called again if your app reruns the helper; protect all money movement with wallet/PSP idempotency.
- No telemetry, private-key custody, background scanning or direct database access is performed by these SDKs.

## Platforms

The transport and action builders are TypeScript with ESM/CommonJS outputs and no runtime dependencies. Node 22+ is the tested server target. Browser, React Native and Electron frontends use the action builders/guards with a reviewer calling their own authenticated backend; `createClient` rejects known browser/React Native environments to reduce accidental secret exposure. This runtime check is a guardrail, not a substitute for secure application architecture.

`examples/browser-reviewer.ts`, `examples/BackendReviewer.swift` and `examples/BackendReviewer.kt` demonstrate that backend boundary. Swift and Kotlin examples are not published native SDKs. React Native may need fetch, AbortController, TextEncoder and secure UUID polyfills; compatibility depends on runtime version. Native mobile, Windows, macOS, Linux, browser and hardware-wallet device matrices remain to be tested. Do not put long-lived API keys in mobile or desktop binaries.

Your backend must authenticate the app user, verify their ownership/permissions, derive the exact action, validate origin/CSRF where applicable, enforce quotas and apply decisions. A client can bypass its own UI guard.

## Build and verify

```sh
npm install
npm run build
npm test
npm pack --dry-run
```

Tests cover transport failures, cancellation, idempotency headers, exact amounts and allow-only execution. The Swift backend example passed a macOS SDK typecheck; the Kotlin example has not been compiled in this environment. The gateway test suite additionally exercises real HTTP and persistent storage. There are no claims of production security certification or live-chain/provider validation.

## License and roadmap

Apache-2.0, copyright PROXIMUS Research Labs Foundation. See LICENSE and NOTICE. No packages have been published by this change. See ROADMAP.md for the staged plan; full binary parsers, provider conformance, audited compute, native libraries and production self-hosting are follow-up work.

## Language packages

All five SDK products are available in TypeScript, Go, Python and Rust under Apache 2.0. The TypeScript package stays at the repository root. Each language has typed feature inputs, guarded execution, exact amounts, hosted/self-hosted URLs, examples and loopback HTTP tests.

| Language | Package and setup |
| --- | --- |
| TypeScript | This directory - ESM, CommonJS and declarations |
| Go | [go/README.md](go/README.md) - standard library, context cancellation |
| Python | [python/README.md](python/README.md) - Python 3.10+, standard library, typed inputs |
| Rust | [rust/README.md](rust/README.md) - blocking reqwest, serde types |

The 0.2.0-alpha.1 packages are available as local archives until registry publication. Python uses the equivalent version 0.2.0a1. No package has been published to npm, PyPI, crates.io or a Go release tag by this change.

Language contract fixtures live in `test/fixtures/language-contract.json` and are copied unchanged into each language package. Root tests verify TypeScript outputs against these fixtures. Website packaging rejects transport or fixture drift. Run every language test job before a release.

## Platform APIs

Use the [platform SDK](https://www.proximus.sh/documentation/platform-sdk) for chat, agents, testing and workspace APIs. This specialized package retains its review contract and execution guards. See the [API reference](https://www.proximus.sh/documentation/api-reference) for current public operations and required scopes.
