# Transactions

Real operations on the Stellar **test network**, made on the published site on 23 December 2026. The money is Circle's test USDC. The first two are the ones in the [video](video/nestra-demo-en.mp4).

Stellar's test network is reset from time to time. If a link stops working, that is why. Making a new purchase on [nestramarket.vercel.app](https://nestramarket.vercel.app) gives you your own five links, under **Check it on Stellar**.

## The contracts

| Contract | Address |
|---|---|
| NESTRA, which holds the money | [`CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) |
| Demo, which plays the other people | [`CAEWCW2FORYCNOZDPLHDELKRZ6LR6BSFDGKJX7ZPMLUJTSK6P73JFR7R`](https://stellar.expert/explorer/testnet/contract/CAEWCW2FORYCNOZDPLHDELKRZ6LR6BSFDGKJX7ZPMLUJTSK6P73JFR7R) |
| Gate, for orders paid with x402 | [`CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ`](https://stellar.expert/explorer/testnet/contract/CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ) |
| Circle's test USDC | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |

## A whole purchase

| Step | What happened | Operation |
|---|---|---|
| 1. Caro pays in | 20.00 USDC go from Caro's fingerprint account to the contract. The shared sheet is complete, and the group reaches 5 | [`04b64372…`](https://stellar.expert/explorer/testnet/tx/04b6437214e695c8bcbbfddeaa603e4da84d2a213446a61f56af2ceecc44e6c2) |
| 2. The purchase closes | The final price is fixed at 40.56 per sheet | [`865cf3b4…`](https://stellar.expert/explorer/testnet/tx/865cf3b4df2c990163c15f1b5cde6661f3ab466826757eeaee619b3dc27010ae) |
| 3. Caro takes money back | 5.32 USDC return | [`6fa3c99c…`](https://stellar.expert/explorer/testnet/tx/6fa3c99cf9e787488029dcfa5ff887037489b301a7794f48be303d5d29c9c411) |
| 4. The shop says it is ready | The time to complain starts | [`de33cd66…`](https://stellar.expert/explorer/testnet/tx/de33cd660c88107e839f6c07476b3a851ced2e7b85aeb1ddb4c71e6ea311e5b3) |
| 5. Caro picks up and confirms | 14.68 USDC are paid out: shop 5.99, workshop 7.56, NESTRA 1.13 | [`53795a73…`](https://stellar.expert/explorer/testnet/tx/53795a739ad0f6207fb73fcfff6f7e89ce26b4273273711b83f0dc25a3876656) |

Caro's account was opened with a fingerprint, played by the browser: [`CA4MVCR6FYS6BVWPSOX3L3FUTN3Q4M42ZXI55VL7JYO4QNSYLP73W6YT`](https://stellar.expert/explorer/testnet/contract/CA4MVCR6FYS6BVWPSOX3L3FUTN3Q4M42ZXI55VL7JYO4QNSYLP73W6YT).

## The shop does not deliver

| Step | Operation |
|---|---|
| 1. Caro pays in 20.00 and the purchase closes | [`40571987…`](https://stellar.expert/explorer/testnet/tx/40571987cbcae6cc406f360279d5cfc3e906c4a944527b6a43fd67b30390531b) |
| 2. The deadline passes and the 20.00 go back. The shop is not paid | [`f3499430…`](https://stellar.expert/explorer/testnet/tx/f3499430b504f10ce445362f17e9aff10dcb42bb2082f0e7db7fac84cb66dcfe) |

## An AI agent buys with x402

The agent used the official x402 client and what [`/api/agents`](https://nestramarket.vercel.app/api/agents) says. Nothing else.

| Step | Operation |
|---|---|
| 1. It asks for the order without paying | The server answers `402 Payment Required` |
| 2. It pays 20.00 USDC to a mailbox that belongs to that order | [`dc309126…`](https://stellar.expert/explorer/testnet/tx/dc3091266a00506e75c78acd25747d7914c426f9e0c5da038c88bc5d94f78bef) |
| 3. The gate checks the payment and takes the spot | [`41e6b03e…`](https://stellar.expert/explorer/testnet/tx/41e6b03e10cdd2ed2c4fd5464949270b7a9064fc7fb44f6d296b37965c28e6aa) |
| 4. The change, 5.32 USDC, goes back to the agent | [`3b97d679…`](https://stellar.expert/explorer/testnet/tx/3b97d6791ce69238a12d393ccca14658d530c8d6c6074d0cf55686a4c0519df8) |
| 5. The person confirms the pickup with a fingerprint, and the shop is paid | [`3863151d…`](https://stellar.expert/explorer/testnet/tx/3863151d66ed1f14b45f9c050256e1ffdae101902b9a9f18a957d9343e2bf476) |

The order's own contract: [`CAOOD74EDJPXOXENUULU4TZG3JSEJGNJJRIYTZCROK7FVTSEUW75BRGV`](https://stellar.expert/explorer/testnet/contract/CAOOD74EDJPXOXENUULU4TZG3JSEJGNJJRIYTZCROK7FVTSEUW75BRGV).

## The code here is the code on Stellar

Build the contracts and compare. The hashes are in [`deployments/testnet.json`](../deployments/testnet.json).

```sh
sh contracts/build.sh
sha256sum contracts/wasm/nestra.wasm
stellar contract fetch --network testnet --id CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ --out-file /tmp/published.wasm
sha256sum /tmp/published.wasm
```

Both lines should say `1bfc9d07a2fc23a1ab3201e25f2a5d2b49604b8f96d921e00a4a71eb6bc2bd01`. The build uses the versions fixed in `Cargo.lock`, Rust 1.99.1 and the Stellar CLI 30.0.1.
