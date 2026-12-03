# SPDX-License-Identifier: Apache-2.0
from dataclasses import dataclass
from .core import (
    VERSION,
    Action,
    Client,
    Reviewer,
    base64_bytes,
    integer,
    invalid,
    one_of,
    review_and_execute,
    text,
)

WALLET_TYPES = ("legacy", "nested-segwit", "native-segwit", "taproot")
NETWORKS = ("mainnet", "testnet", "signet", "regtest")


def derivation_path(wallet_type: str, network: str, account: int = 0) -> str:
    one_of(wallet_type, WALLET_TYPES, "wallet type")
    one_of(network, NETWORKS, "Bitcoin network")
    if type(account) is not int or not 0 <= account < 2**31:
        invalid("Invalid account index.")
    purpose = dict(zip(WALLET_TYPES, (44, 49, 84, 86)))[wallet_type]
    return f"m/{purpose}'/{0 if network == 'mainnet' else 1}'/{account}'"


@dataclass
class BitcoinOutput:
    address: str
    satoshis: str


@dataclass
class BitcoinPayment:
    request_id: str
    origin: str
    network: str
    wallet_type: str
    account: str
    psbt: str
    outputs: list[BitcoinOutput]


def bitcoin_action(payment: BitcoinPayment) -> Action:
    one_of(payment.network, NETWORKS, "Bitcoin network")
    one_of(payment.wallet_type, WALLET_TYPES, "wallet type")
    data = base64_bytes(payment.psbt, "PSBT")
    if len(data) < 6 or not data.startswith(b"psbt\xff"):
        invalid("Expected a base64 PSBT envelope.")
    if not 1 <= len(payment.outputs) <= 256:
        invalid("Provide 1-256 decoded outputs.")
    outputs = [
        {
            "address": text(o.address, "output address"),
            "satoshis": integer(o.satoshis, "satoshis", 2100000000000000),
        }
        for o in payment.outputs
    ]
    if sum(int(o["satoshis"]) for o in outputs) > 2100000000000000:
        invalid("Outputs exceed Bitcoin supply.")
    return Action(
        payment.request_id,
        "bitcoin",
        "wallet_signature",
        payment.origin,
        {"psbt": payment.psbt, "outputs": outputs},
        account=payment.account,
        context={
            "bitcoin_network": payment.network,
            "wallet_type": payment.wallet_type,
            "adapter_version": VERSION,
        },
    ).validated()


def review_and_sign_psbt(
    payment: BitcoinPayment, reviewer: Reviewer, sign, *, cancel=None
):
    return review_and_execute(
        bitcoin_action(payment),
        reviewer,
        lambda action, _: sign(action.payload["psbt"]),
        cancel=cancel,
    )


class BitcoinClient(Client):
    def review_payment(self, payment: BitcoinPayment, *, cancel=None):
        return self.review(bitcoin_action(payment), cancel=cancel)
