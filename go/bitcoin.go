// SPDX-License-Identifier: Apache-2.0
package proximus

import (
	"bytes"
	"context"
	"fmt"
	"math/big"
)

type WalletType string

const (
	Legacy       WalletType = "legacy"
	NestedSegwit WalletType = "nested-segwit"
	NativeSegwit WalletType = "native-segwit"
	Taproot      WalletType = "taproot"
)

func DerivationPath(wallet WalletType, network string, account uint32) (string, error) {
	purposes := map[WalletType]int{Legacy: 44, NestedSegwit: 49, NativeSegwit: 84, Taproot: 86}
	purpose, ok := purposes[wallet]
	if !ok || !oneOf(network, "mainnet", "testnet", "signet", "regtest") || account >= 0x80000000 {
		return "", invalid("Invalid wallet, network or account index.")
	}
	coin := 1
	if network == "mainnet" {
		coin = 0
	}
	return fmt.Sprintf("m/%d'/%d'/%d'", purpose, coin, account), nil
}

type BitcoinOutput struct {
	Address  string `json:"address"`
	Satoshis string `json:"satoshis"`
}
type BitcoinPayment struct {
	RequestID  string          `json:"request_id"`
	Origin     string          `json:"origin"`
	Network    string          `json:"network"`
	WalletType WalletType      `json:"wallet_type"`
	Account    string          `json:"account"`
	PSBT       string          `json:"psbt"`
	Outputs    []BitcoinOutput `json:"outputs"`
}

func BitcoinAction(p BitcoinPayment) (Action, error) {
	if _, e := DerivationPath(p.WalletType, p.Network, 0); e != nil {
		return Action{}, e
	}
	b, e := base64Bytes(p.PSBT, 32768)
	if e != nil {
		return Action{}, e
	}
	if len(b) < 6 || !bytes.Equal(b[:5], []byte{'p', 's', 'b', 't', 255}) {
		return Action{}, invalid("Expected a base64 PSBT envelope.")
	}
	if len(p.Outputs) < 1 || len(p.Outputs) > 256 {
		return Action{}, invalid("Provide 1-256 decoded outputs.")
	}
	sum := new(big.Int)
	for _, o := range p.Outputs {
		if e = text(o.Address, "output address", 256); e != nil {
			return Action{}, e
		}
		if e = integer(o.Satoshis, "2100000000000000"); e != nil {
			return Action{}, e
		}
		n, _ := new(big.Int).SetString(o.Satoshis, 10)
		sum.Add(sum, n)
	}
	if e = integer(sum.String(), "2100000000000000"); e != nil {
		return Action{}, e
	}
	if e = text(p.Account, "account", 256); e != nil {
		return Action{}, e
	}
	return (Action{RequestID: p.RequestID, Origin: p.Origin, Network: "bitcoin", ActionType: "wallet_signature", Account: p.Account, Payload: map[string]any{"psbt": p.PSBT, "outputs": p.Outputs}, Context: map[string]any{"bitcoin_network": p.Network, "wallet_type": string(p.WalletType), "adapter_version": Version}}).snapshot()
}
func (c *Client) ReviewPayment(ctx context.Context, p BitcoinPayment) (Review, error) {
	a, e := BitcoinAction(p)
	if e != nil {
		return Review{}, e
	}
	return c.Review(ctx, a)
}
func ReviewAndSignPSBT[T any](ctx context.Context, p BitcoinPayment, reviewer Reviewer, sign func(context.Context, string) (T, error)) (Review, T, error) {
	a, e := BitcoinAction(p)
	if e != nil {
		var zero T
		return Review{}, zero, e
	}
	return ReviewAndExecute(ctx, a, reviewer, func(ctx context.Context, a Action, _ Review) (T, error) { return sign(ctx, a.Payload["psbt"].(string)) })
}
