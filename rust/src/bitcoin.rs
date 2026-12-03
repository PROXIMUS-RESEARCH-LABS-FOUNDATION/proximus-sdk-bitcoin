// SPDX-License-Identifier: Apache-2.0
use crate::core::*;
use serde::{Deserialize, Serialize};
use serde_json::json;
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum WalletType {
    Legacy,
    NestedSegwit,
    NativeSegwit,
    Taproot,
}
pub fn derivation_path(wallet: WalletType, network: &str, account: u32) -> Result<String> {
    if !matches!(network, "mainnet" | "testnet" | "signet" | "regtest") || account >= 0x80000000 {
        return Err(invalid("Invalid network or account index."));
    }
    let purpose = match wallet {
        WalletType::Legacy => 44,
        WalletType::NestedSegwit => 49,
        WalletType::NativeSegwit => 84,
        WalletType::Taproot => 86,
    };
    let coin = if network == "mainnet" { 0 } else { 1 };
    Ok(format!("m/{purpose}'/{coin}'/{account}'"))
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct BitcoinOutput {
    pub address: String,
    pub satoshis: String,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct BitcoinPayment {
    pub request_id: String,
    pub origin: String,
    pub network: String,
    pub wallet_type: WalletType,
    pub account: String,
    pub psbt: String,
    pub outputs: Vec<BitcoinOutput>,
}
pub fn bitcoin_action(p: &BitcoinPayment) -> Result<Action> {
    derivation_path(p.wallet_type, &p.network, 0)?;
    text(&p.account, 256)?;
    let bytes = base64_bytes(&p.psbt, 32768)?;
    if bytes.len() < 6 || !bytes.starts_with(b"psbt\xff") {
        return Err(invalid("Expected a base64 PSBT envelope."));
    }
    if p.outputs.is_empty() || p.outputs.len() > 256 {
        return Err(invalid("Provide 1-256 decoded outputs."));
    }
    let mut total = 0u64;
    for output in &p.outputs {
        text(&output.address, 256)?;
        integer(&output.satoshis, Some("2100000000000000"))?;
        total += output
            .satoshis
            .parse::<u64>()
            .map_err(|_| invalid("Invalid satoshis."))?;
    }
    if total > 2100000000000000 {
        return Err(invalid("Outputs exceed Bitcoin supply."));
    }
    action(
        json!({"request_id":p.request_id,"origin":p.origin,"network":"bitcoin","action_type":"wallet_signature","account":p.account,"payload":{"psbt":p.psbt,"outputs":p.outputs},"context":{"bitcoin_network":p.network,"wallet_type":p.wallet_type,"adapter_version":VERSION}}),
    )
}
impl Client {
    pub fn review_payment(&self, p: &BitcoinPayment, cancel: &Cancellation) -> Result<Review> {
        self.review(&bitcoin_action(p)?, cancel)
    }
}
pub fn review_and_sign_psbt<T>(
    p: &BitcoinPayment,
    reviewer: impl FnOnce(&Action) -> Result<Review>,
    sign: impl FnOnce(&str) -> Result<T>,
    cancel: &Cancellation,
) -> Result<(Review, T)> {
    review_and_execute(
        &bitcoin_action(p)?,
        reviewer,
        |a, _| {
            sign(
                a.payload["psbt"]
                    .as_str()
                    .ok_or_else(|| invalid("Missing PSBT."))?,
            )
        },
        cancel,
    )
}
