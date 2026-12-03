// Run on your backend with real validated inputs. No signing or charging occurs.
import { createBitcoinClient, requireAllow } from "@proximuslabs/sdk-bitcoin";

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
