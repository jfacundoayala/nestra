# Transactions

Real operations on the Stellar **test network**, made on the published site on 23 December 2026, except where we say that they came from the command line. The money is Circle's test USDC. Four of them are the ones in the [video](https://nestramarket.vercel.app/video/nestra-demo-en.mp4): the whole purchase, the shop that does not deliver, and the two agents.

Stellar's test network is reset from time to time. If a link stops working, that is why. Making a new purchase on [nestramarket.vercel.app](https://nestramarket.vercel.app) gives you your own five links, under **Check it on Stellar**.

## The contracts

| Contract | Address |
|---|---|
| NESTRA, which holds the money | [`CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) |
| Demo, which plays the other people | [`CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ`](https://stellar.expert/explorer/testnet/contract/CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ) |
| Gate, for orders paid with x402 | [`CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ`](https://stellar.expert/explorer/testnet/contract/CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ) |
| Permit, a person's limit for their agent | [`CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX`](https://stellar.expert/explorer/testnet/contract/CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX) |
| Circle's test USDC | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |

The names of the people in the demo changed on that day, and with them its contract. "The group does not fill up" and "A buyer complains and the arbiter decides" were made with [the one before](https://stellar.expert/explorer/testnet/contract/CAEWCW2FORYCNOZDPLHDELKRZ6LR6BSFDGKJX7ZPMLUJTSK6P73JFR7R). The rest, with the contracts of this table. The one that holds the money has always been the same.

## A whole purchase

| Step | What happened | Operation |
|---|---|---|
| 1. Emily pays in | 20.00 USDC go from Emily's fingerprint account to the contract. The shared sheet is complete, and the group reaches 5 | [`19b9c00b…`](https://stellar.expert/explorer/testnet/tx/19b9c00bdde54c8cda6ad29dd24c72f9a5e449b100694bc125d24ea7f98092a0) |
| 2. The purchase closes | The final price is fixed at 40.56 per sheet | [`5e5f14ae…`](https://stellar.expert/explorer/testnet/tx/5e5f14ae97815e4b69ded417a511ac3eb35805638d06edde7d06f2d27a550d08) |
| 3. Emily takes money back | 5.32 USDC return | [`7246aff1…`](https://stellar.expert/explorer/testnet/tx/7246aff13827b92d5e186e4924377dba3596ea10654b64949315b80cce14603a) |
| 4. The shop says it is ready | The time to complain starts | [`05516c5e…`](https://stellar.expert/explorer/testnet/tx/05516c5e361cb4071c5c80c243cbb075c72b11611b45d6575522dac7c54ae270) |
| 5. Emily picks up and confirms | 14.68 USDC are paid out: shop 5.99, workshop 7.56, NESTRA 1.13 | [`606a0a42…`](https://stellar.expert/explorer/testnet/tx/606a0a42bf7524eb5cfc54840cf8d6046e116ad3c17c2e84416918c5fd4de93e) |

Emily's account was opened with a fingerprint, played by the browser: [`CCKYOWHFUHUXZQRWW5SBQHRHUHF47DRGBGCUVW42IZ4ZRCVIVMVR6OU4`](https://stellar.expert/explorer/testnet/contract/CCKYOWHFUHUXZQRWW5SBQHRHUHF47DRGBGCUVW42IZ4ZRCVIVMVR6OU4).

## The shop does not deliver

| Step | Operation |
|---|---|
| 1. Emily pays in 20.00 and the purchase closes | [`b4e6c801…`](https://stellar.expert/explorer/testnet/tx/b4e6c801a035cce02c5eb50300fc87ba720ec62baef3789a8c84b9546c38717f) |
| 2. The deadline passes and the 20.00 go back. The shop is not paid | [`bb69cf7f…`](https://stellar.expert/explorer/testnet/tx/bb69cf7f1c7d469ff226bc859893a9b1b4424f29d30e0b4d16af00730dbea69b) |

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

## Nobody answers a complaint

The arbiter could also say nothing. The contract gives them a time to answer, and after it the buyer takes the money back. In the demo that takes about a month, so we published another purchase where the whole wait is ten minutes, all from the command line. In it a buyer asks for one whole unit and deposits up to 4.00.

| Step | Operation |
|---|---|
| 1. A purchase is published. The contract gives five minutes to complain and five to answer | [`4770e293…`](https://stellar.expert/explorer/testnet/tx/4770e293912431ee22f28627433ea66da01c53d5191232eb9eb02968c6af6488) |
| 2. The buyer pays in 4.00 | [`07bdf541…`](https://stellar.expert/explorer/testnet/tx/07bdf5412f699ddf18a41c22da9e790cf293c6526e6bcd608546f4319953d4f7) |
| 3. The purchase closes. The unit costs 3.12 | [`c46fa289…`](https://stellar.expert/explorer/testnet/tx/c46fa289b4653a056ebaca4bc510e9e13b08f7e6732aeb0656fed1135d21eac0) |
| 4. The shop says the order is ready | [`37aa2904…`](https://stellar.expert/explorer/testnet/tx/37aa290430c381c2a9ece9ec1f14459a8e97637ca721f24a19450cd4c324b104) |
| 5. The buyer reports a problem, and the payment stops | [`cc1b4191…`](https://stellar.expert/explorer/testnet/tx/cc1b41914f25144951f1b1f0b0ef46c379995f03624d2741fa015090a5be4103) |
| 6. The 0.88 that was not spent goes back at once | [`8dd7871f…`](https://stellar.expert/explorer/testnet/tx/8dd7871fca687b5e5e1280ff52879ffbcc780ca4fbbf5f96b26bb797507275f2) |
| 7. The buyer asks for the other 3.12 before the time is over | The contract refuses it, so there is no operation |
| 8. Ten minutes later, nobody has answered. The 3.12 go back to the buyer | [`666158ea…`](https://stellar.expert/explorer/testnet/tx/666158ea6011c60ee09ddf8342fcb3ae66336c86805e352d02981d8a879bb0dc) |

It protects the buyer when the arbiter fails, and it has a cost: someone who complains without a reason gets the money back too. A real service needs an arbiter who answers.

## Taking money back without our site

If our site disappears, the money does not. The refund [`e88ea9b0…`](https://stellar.expert/explorer/testnet/tx/e88ea9b001db316e81c5ce841ea77acffb8df1c89d99c94cb9b2eac01b489b79), the last step of [A buyer complains and the arbiter decides](#a-buyer-complains-and-the-arbiter-decides), was requested with Stellar's own command line, from an account that is not the buyer's, and **the 14.68 went to the buyer all the same**. The contract does not let whoever asks choose where the money goes.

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
| 2. It pays 20.00 USDC to a mailbox that belongs to that order | [`265197c2…`](https://stellar.expert/explorer/testnet/tx/265197c24f1669a5854407ddfd4898b8c133ca328e9da0cce4f269c0ea6dbe22) |
| 3. The gate checks the payment and takes the spot | [`c32716f1…`](https://stellar.expert/explorer/testnet/tx/c32716f1787a8d33ef70210c3b1306f591d8329aa68d8f2d866714a4268036c8) |
| 4. The change, 5.32 USDC, goes back to the agent | [`f4af26b7…`](https://stellar.expert/explorer/testnet/tx/f4af26b7007fc3a8b12b115936dc51c5dd686459c8160041b8bd743d1a7721e9) |
| 5. The person confirms the pickup with a fingerprint, and the shop is paid | [`d36d895c…`](https://stellar.expert/explorer/testnet/tx/d36d895c8beedf50ae291f10859cb50ae7d2fa8da4045e95610303ef11171bed) |

The order's own contract: [`CDG3WUW4ICFA5AIQNS3WNB3SE5IMGXF3ZY6D43ASZMEEH3EOUUYL2NWX`](https://stellar.expert/explorer/testnet/contract/CDG3WUW4ICFA5AIQNS3WNB3SE5IMGXF3ZY6D43ASZMEEH3EOUUYL2NWX).

## An AI agent buys within a limit

One fingerprint lets the agent spend up to 30.00 USDC in this shop. After that it signs alone, with its own key, and the money goes straight from the person's account to the order. In this demo the page plays the agent.

| Step | Operation |
|---|---|
| 1. The person gives the permission: 30.00 USDC, 7 days, one shop | [`e6a93c48…`](https://stellar.expert/explorer/testnet/tx/e6a93c48ff85107eb9d529b3e3e4c8b99d39af5687e0c317884f76082b64c66a) |
| 2. The agent takes the last spot. It sets aside 20.00, so 10.00 are left | [`950ecd6c…`](https://stellar.expert/explorer/testnet/tx/950ecd6c62ab78a61f61ff0d865d425c1ca4e6d269378d912df5ee3bee477924) |
| 3. It tries to buy another one, which asks for 20.00 | Stellar refuses it before it is sent, so there is no operation and nothing moves |
| 4. The person confirms the pickup with a fingerprint, and the shop is paid | [`d1fc42e1…`](https://stellar.expert/explorer/testnet/tx/d1fc42e1d395a5ff2e6a0439bd45b3a3fe282204a6a90eef4167e7ce3899205c) |
| 5. The person takes the permission back | [`8123ea57…`](https://stellar.expert/explorer/testnet/tx/8123ea570131f43dc3d6e8fc5d341d2f1b078e207085375b58ed163bbe724a9d) |

The order's own contract: [`CDZ2UAFNZOZDUN2US56ABEFL7YL6DRC7334F54IWOJTG2SGL5UICGOBP`](https://stellar.expert/explorer/testnet/contract/CDZ2UAFNZOZDUN2US56ABEFL7YL6DRC7334F54IWOJTG2SGL5UICGOBP).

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
