import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WALLET_TYPES, bitcoinAction, derivationPath, reviewAndSignPsbt } from '../dist/esm/index.js';
const payment = { requestId: 'btc_1', origin: 'https://wallet.test', network: 'mainnet', walletType: 'taproot', account: 'wallet-account', psbt: Buffer.from('70736274ff00', 'hex').toString('base64'), outputs: [{ address: 'caller-validated-address', satoshis: '1000' }] };
test('supports four explicit address families and derivation purposes', () => {
  assert.deepEqual(WALLET_TYPES.map(type => derivationPath(type, 'mainnet')), ["m/44'/0'/0'", "m/49'/0'/0'", "m/84'/0'/0'", "m/86'/0'/0'"]);
  assert.equal(derivationPath('taproot', 'signet', 3), "m/86'/1'/3'");
  for (const walletType of WALLET_TYPES) assert.equal(bitcoinAction({ ...payment, walletType }).context.wallet_type, walletType);
});
test('rejects malformed PSBT, unsafe amounts and unknown wallet types', () => {
  for (const psbt of ['rawtx', 'AAAA', 'cHNidP9=']) assert.throws(() => bitcoinAction({ ...payment, psbt }));
  assert.throws(() => bitcoinAction({ ...payment, outputs: [{ address: 'x', satoshis: 1000 }] }));
  assert.throws(() => bitcoinAction({ ...payment, walletType: 'unknown' }));
  assert.throws(() => bitcoinAction({ ...payment, outputs: [{ address: 'x', satoshis: '2100000000000001' }] }));
});
test('does not sign challenged PSBT and signs exact reviewed bytes on allow', async () => {
  let signed;
  const review = verdict => async action => ({ ok: true, request_id: action.request_id, analysis_status: 'completed', environment: 'sandbox', risk_score: 0, verdict });
  await assert.rejects(reviewAndSignPsbt(payment, review('challenge'), async psbt => { signed = psbt; }));
  assert.equal(signed, undefined);
  await reviewAndSignPsbt(payment, review('allow'), async psbt => { signed = psbt; return 'signed-by-wallet'; });
  assert.equal(signed, payment.psbt);
});
