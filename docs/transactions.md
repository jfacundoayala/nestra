# Transactions

Real operations on the Stellar **test network**, made on the published site on 23 December 2026. The money is Circle's test USDC. The first two are the ones in the [video](video/nestra-demo-en.mp4).

Stellar's test network is reset from time to time. If a link stops working, that is why. Making a new purchase on [nestramarket.vercel.app](https://nestramarket.vercel.app) gives you your own five links, under **Check it on Stellar**.

## The contracts

| Contract | Address |
|---|---|
| NESTRA, which holds the money | [`CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) |
| Demo, which plays the other people | [`CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ`](https://stellar.expert/explorer/testnet/contract/CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ) |
| Gate, for orders paid with x402 | [`CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ`](https://stellar.expert/explorer/testnet/contract/CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ) |
| Permit, a person's limit for their agent | [`CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX`](https://stellar.expert/explorer/testnet/contract/CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX) |
| Circle's test USDC | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |

The names of the people in the demo changed later, and with them its contract. The purchases below were made with [the one before](https://stellar.expert/explorer/testnet/contract/CAEWCW2FORYCNOZDPLHDELKRZ6LR6BSFDGKJX7ZPMLUJTSK6P73JFR7R), except the last one, which is with the contracts of this table. The one that holds the money has always been the same.

## A whole purchase

| Step | What happened | Operation |
|---|---|---|
| 1. Emily pays in | 20.00 USDC go from Emily's fingerprint account to the contract. The shared sheet is complete, and the group reaches 5 | [`04b64372…`](https://stellar.expert/explorer/testnet/tx/04b6437214e695c8bcbbfddeaa603e4da84d2a213446a61f56af2ceecc44e6c2) |
| 2. The purchase closes | The final price is fixed at 40.56 per sheet | [`865cf3b4…`](https://stellar.expert/explorer/testnet/tx/865cf3b4df2c990163c15f1b5cde6661f3ab466826757eeaee619b3dc27010ae) |
| 3. Emily takes money back | 5.32 USDC return | [`6fa3c99c…`](https://stellar.expert/explorer/testnet/tx/6fa3c99cf9e787488029dcfa5ff887037489b301a7794f48be303d5d29c9c411) |
| 4. The shop says it is ready | The time to complain starts | [`de33cd66…`](https://stellar.expert/explorer/testnet/tx/de33cd660c88107e839f6c07476b3a851ced2e7b85aeb1ddb4c71e6ea311e5b3) |
| 5. Emily picks up and confirms | 14.68 USDC are paid out: shop 5.99, workshop 7.56, NESTRA 1.13 | [`53795a73…`](https://stellar.expert/explorer/testnet/tx/53795a739ad0f6207fb73fcfff6f7e89ce26b4273273711b83f0dc25a3876656) |

Emily's account was opened with a fingerprint, played by the browser: [`CA4MVCR6FYS6BVWPSOX3L3FUTN3Q4M42ZXI55VL7JYO4QNSYLP73W6YT`](https://stellar.expert/explorer/testnet/contract/CA4MVCR6FYS6BVWPSOX3L3FUTN3Q4M42ZXI55VL7JYO4QNSYLP73W6YT).

## The shop does not deliver

| Step | Operation |
|---|---|
| 1. Emily pays in 20.00 and the purchase closes | [`40571987…`](https://stellar.expert/explorer/testnet/tx/40571987cbcae6cc406f360279d5cfc3e906c4a944527b6a43fd67b30390531b) |
| 2. The deadline passes and the 20.00 go back. The shop is not paid | [`f3499430…`](https://stellar.expert/explorer/testnet/tx/f3499430b504f10ce445362f17e9aff10dcb42bb2082f0e7db7fac84cb66dcfe) |

## The group does not fill up

Sarah and Mike paid for their part of a sheet, and nobody took the last spot. Only that sheet is cancelled: the people who ordered whole sheets in the same purchase go on.

| Step | Operation |
|---|---|
| 1. Sarah pays in 58.00 and Mike 32.00 | [`c5a49e56…`](https://stellar.expert/explorer/testnet/tx/c5a49e562444388a64b6d09d51b8afc62d58dd6b76efd2951c9bde51b56576db) |
| 2. Time runs out and the purchase closes | [`8d9983db…`](https://stellar.expert/explorer/testnet/tx/8d9983db827f9aefa39c96a80798d1832135997728524c2ae665961a5ea843ad) |
| 3. 58.00 go back to Sarah | [`4bebd393…`](https://stellar.expert/explorer/testnet/tx/4bebd393dbbbe8f82d92bd08fb6928beaf492e43d2a9a71681387604186dfb22) |
| 4. 32.00 go back to Mike | [`947dda2e…`](https://stellar.expert/explorer/testnet/tx/947dda2e829e31304098c67d21594a71d3bbb319bd03c2ac8ac9673bc859e0bc) |

## A buyer complains and the arbiter decides

Two purchases with the same complaint and opposite decisions. The buyer's steps were made on the site. The site has no screen for the arbiter: in this prototype the team holds that key and used the command line.

| Step | The arbiter refunds | The arbiter pays the shop |
|---|---|---|
| 1. The buyer pays in 20.00 | [`053a3181…`](https://stellar.expert/explorer/testnet/tx/053a3181f9878e1bf2e9867989295f6ca33906c019ff92eb78a025265a6985de) | [`16e0b089…`](https://stellar.expert/explorer/testnet/tx/16e0b0891ed8b020127f306cbc1fa548bfdf76ce4d12611c606857b58196c939) |
| 2. After the purchase closes, 5.32 go back | [`4f9dddcb…`](https://stellar.expert/explorer/testnet/tx/4f9dddcbc9ed71f845c2326c4e7da750a064c38164f8bd90a33a16de6980c7d4) | [`919c2207…`](https://stellar.expert/explorer/testnet/tx/919c22070ccf82b2fb71465dafe3f14ac0d59842c0ee6b3ce731e3f9c784b50a) |
| 3. The shop says the order is ready | [`c8c6423c…`](https://stellar.expert/explorer/testnet/tx/c8c6423c70e8354fe65ccbbff570af869d2354f5eb3d6baebc2750c5ab89cdf2) | [`c08a533b…`](https://stellar.expert/explorer/testnet/tx/c08a533bb0e1e3f128c360d6f4b0cdea06c58b36ff2765ce6aa6c5868af463ff) |
| 4. The buyer reports a problem, and the payment stops | [`5b2a0a8d…`](https://stellar.expert/explorer/testnet/tx/5b2a0a8de94cdd707c9fabeb5f6d8458fbacdec11df2a9af90b6ecfc8b17aa61) | [`01210553…`](https://stellar.expert/explorer/testnet/tx/01210553c8a23a5e9a3091a19fdf4de74ec9cfeb549885702bcbfd3b2ced1a3e) |
| 5. The arbiter decides | [`e0952cf6…`](https://stellar.expert/explorer/testnet/tx/e0952cf66ebee8461315946e7eb80356462b2a26d806cd9cb75e3e65449321b8) | [`1665d455…`](https://stellar.expert/explorer/testnet/tx/1665d45541b174809673ef394c07263f631242f54f6a0c313e2ed5b71fbe549c): shop 5.99, workshop 7.56 |
| 6. The other 14.68 go back to the buyer | [`e88ea9b0…`](https://stellar.expert/explorer/testnet/tx/e88ea9b001db316e81c5ce841ea77acffb8df1c89d99c94cb9b2eac01b489b79) | |

## Taking money back without our site

If our site disappears, the money does not. The refund in step 6 above was requested with Stellar's own command line, from an account that is not the buyer's, and **the 14.68 went to the buyer all the same**. The contract does not let whoever asks choose where the money goes.

```sh
stellar contract invoke --network testnet --source <any account with test XLM> \
  --id CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ \
  -- claim --id <purchase> --buyer <the buyer's address>
```

It works once the purchase is closed and there is something to give back.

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

GitHub does this check: it builds the six contracts from this source and compares them with the ones people use. [See the runs](https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml). GitHub asks you to sign in to read the details, so these are the hashes it compares, the same as in [`deployments/testnet.json`](../deployments/testnet.json):

| Contract | What it is | SHA-256 |
|---|---|---|
| `nestra` | The purchase | `1bfc9d07a2fc23a1ab3201e25f2a5d2b49604b8f96d921e00a4a71eb6bc2bd01` |
| `gate` | The door for agents | `3da6ae3a00948a77b20565c62f5f826ba7068516e49325b0d394d91a04a39a97` |
| `mailbox` | One per agent's order | `e3a1fe4883f067176af60f0a04ab98e28a432a196ef8adb3cec400fec44f25a9` |
| `permit` | A person's limit for their agent | `8da6cbf5f1b78e3309dca694b1f0e0fcfad97cbbdb95996143661e9b83b1b7a0` |
| `demo` | Prepares each visit | `4fc4f7549657dfea4f8f6c6921ed02e940bf4cb6653860922bda78ca0d54d109` |
| `person` | The other people of the demo | `c7c1d5e36e806f19e0e3cff1a1d8b2b55f84fdbfe12c441233fdb9caae69165a` |

To repeat it yourself:

```sh
sh contracts/build.sh
sha256sum contracts/wasm/nestra.wasm
stellar contract fetch --network testnet --id CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ --out-file /tmp/published.wasm
sha256sum /tmp/published.wasm
```

Both lines should say `1bfc9d07a2fc23a1ab3201e25f2a5d2b49604b8f96d921e00a4a71eb6bc2bd01`. The gate says which mailbox it uses if you call its `get_setup`. The build uses the versions fixed in `Cargo.lock`, Rust 1.99.1 and the Stellar CLI 30.0.1.
