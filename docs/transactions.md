# Transactions

Real transactions on Stellar **testnet**, made on the published site from 23 to 25 December 2026 (UTC), except where we say that they came from the command line or from a page on our computer. The money is Circle's test USDC. Four of the cases below are in the [video](https://nestramarket.vercel.app/video/nestra-demo-en.mp4): the whole purchase, the shop that does not deliver, and the two agents.

Testnet is reset from time to time. If a link stops working, that is why. Making a new purchase on [nestramarket.vercel.app](https://nestramarket.vercel.app) gives you your own five links, under **Check it on Stellar**.

## The contracts

| Contract | Address |
|---|---|
| NESTRA, which holds the money | [`CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) |
| Demo, which plays the other people | [`CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ`](https://stellar.expert/explorer/testnet/contract/CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ) |
| Gate, for orders paid with x402 | [`CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ`](https://stellar.expert/explorer/testnet/contract/CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ) |
| Permit, a person's limit for their agent | [`CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX`](https://stellar.expert/explorer/testnet/contract/CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX) |
| Mailbox, one instance per agent order | Uploaded Wasm `e3a1fe4883f067176af60f0a04ab98e28a432a196ef8adb3cec400fec44f25a9`. Example instance from a published x402 order: [`CB7AWFOHUDH6M2GYQOG77YFRZSOBYN2D7SERDJNGACCDQCAF26LBUK46`](https://stellar.expert/explorer/testnet/contract/CB7AWFOHUDH6M2GYQOG77YFRZSOBYN2D7SERDJNGACCDQCAF26LBUK46) |
| Person, the demo's automatic buyers | Uploaded Wasm `c7c1d5e36e806f19e0e3cff1a1d8b2b55f84fdbfe12c441233fdb9caae69165a`. One current demo person: [`CDVB6E6QFT3KKEE4WLI5T3ZXYEWJN3BZNULQUSGRSV3AKOXCZLY4APVH`](https://stellar.expert/explorer/testnet/contract/CDVB6E6QFT3KKEE4WLI5T3ZXYEWJN3BZNULQUSGRSV3AKOXCZLY4APVH) |
| Circle's test USDC | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |

GitHub compared all six NESTRA contracts with this source in [verification run 51842942854](https://github.com/jfacundoayala/nestra/actions/runs/51842942854).

The names of the people in the demo changed on 23 December, and with them its contract. "The group does not fill up" and "A buyer complains and the arbiter decides" were made with [the one before](https://stellar.expert/explorer/testnet/contract/CAEWCW2FORYCNOZDPLHDELKRZ6LR6BSFDGKJX7ZPMLUJTSK6P73JFR7R). The rest were made with the contracts in this table. The one that holds the money has always been the same.

## A whole purchase

| Step | What happened | Transaction |
|---|---|---|
| 1. Emily makes the deposit | 20.00 USDC go from Emily's fingerprint account to the contract. The shared sheet is full, and the group reaches 5 sheets | [`b04f4d8a…`](https://stellar.expert/explorer/testnet/tx/b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed) |
| 2. The purchase closes | The final price is fixed at 40.56 per sheet | [`ff8cf1d4…`](https://stellar.expert/explorer/testnet/tx/ff8cf1d488b94062d847e31b523f622fbeed15de0fe009513201da5e899ae2c6) |
| 3. Emily gets money back | 5.32 USDC return | [`ba01e527…`](https://stellar.expert/explorer/testnet/tx/ba01e527bb55b03ec52b644023c1e15a7ca4b898d7c78a78f517a94ad08fe26c) |
| 4. The shop says it is ready | The time to report a problem starts | [`1210d8a9…`](https://stellar.expert/explorer/testnet/tx/1210d8a9654f432db5bbc48e54ade7722c80db62541ad61094fd54efeb602820) |
| 5. Emily picks up and confirms | Of her 14.68 USDC, 13.56 leave the contract in this transaction. The shop gets 5.99 and the workshop 7.56. NESTRA's 1.13 is recorded as a fee and stays in the contract until anyone calls `collect_fees` | [`2fc08466…`](https://stellar.expert/explorer/testnet/tx/2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc) |

These amounts are rounded to two decimals and USDC has seven. Stellar Expert writes the 5.32 that came back as `53152000`, which is 5.3152. To the last decimal 13.5552 of the 14.6848 leave and 1.1296 stay, so the rounded parts look one cent apart. In this demo the shop that is paid is our own Demo contract and not a real shop.

Emily's account was opened with a fingerprint, simulated by the browser. We have not yet tested the fingerprint account on a real phone. The account is [`CCVTQB3HJO4F2AGWDP4R6HWD4NWYW5FN6UZJSOG5I5PLHXS42JZM25AX`](https://stellar.expert/explorer/testnet/contract/CCVTQB3HJO4F2AGWDP4R6HWD4NWYW5FN6UZJSOG5I5PLHXS42JZM25AX).

## The example accounts were renewed

Stellar archives what nobody renews. On 25 December 2026 we renewed the two fingerprint accounts of these examples, [Emily's](https://stellar.expert/explorer/testnet/tx/1b8ae37c19155e6ec2c24866cea121a73b78230b5637380a72dd446558416c77) and [the one of the agent's owner](https://stellar.expert/explorer/testnet/tx/63ce9f4c428cee26de90737628bbc888d18706201dd585a9ac1d56debebb6375). The contract of each account is renewed until late February 2027. The records of its key and its rules are renewed only until about 22 January 2027. Archived is not deleted, and a later transaction can [restore it](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/state-archival). We have not tested that.

## Your own plan in Cut

The Cut screen turns your pieces into a shared sheet in the same contract. One person marks their pieces, deposits and sends a link. Someone else opens it in another browser and takes the rest. The shop and the buyer of the other sheet are example accounts.

**Two people share one sheet.** Our test opened both browsers on 25 December 2026, each with its own account. The page ran on our computer with the code of this repository, against the same testnet contract. A whole sheet was 43.68 USDC.

| Step | Transaction |
|---|---|
| 1. The first person deposits 28.392 USDC for their pieces | [`b564ebb5…`](https://stellar.expert/explorer/testnet/tx/b564ebb53043d2398e0a333ee17908257ed5d396d271ec6177b34cf58416c0dc) |
| 2. The second person opens the link and deposits 18.928 USDC. The sheet is full | [`48f69f99…`](https://stellar.expert/explorer/testnet/tx/48f69f99568edfea3e7297b9ceec1e842dfe6276def57b2c17e726626102f57b) |
| 3. The purchase closes at 40.56 per sheet and not at 43.68 | [`476973f1…`](https://stellar.expert/explorer/testnet/tx/476973f17539639d396511486dbf28aab504fbd74a8363ea587308397b0518f8) |
| 4. The second person gets 1.248 USDC back and pays 17.68 with the cut | [`ea1ccb4e…`](https://stellar.expert/explorer/testnet/tx/ea1ccb4e66eb50be9572e12d91b92f228d74e302196b97a05caf704254a6b259) |
| 5. The first person gets 1.872 USDC back and pays 26.52 with the cut | [`4331bd12…`](https://stellar.expert/explorer/testnet/tx/4331bd1262eeb3a907b0e2b99bc7dac46e90b3ecad93f75bce85aaaa286cec15) |
| 6. The shop says the pieces are ready | [`c8447b0c…`](https://stellar.expert/explorer/testnet/tx/c8447b0cc0bd86af714a8b5560fc8a33d42da74b2d09108fab30a50475684074) |
| 7. The second person confirms. 14.976 USDC are for the shop, 1.344 for the workshop and 1.36 is the fee | [`d4488efd…`](https://stellar.expert/explorer/testnet/tx/d4488efde36522d431a937507a29010885ba7c1b16377fc3694b10a5fb649f2a) |

**Nobody else joins.** This one is from the version before the link existed, when the offer lasted 10 minutes. We closed it and sent the refund from the command line with another account, because anyone can do both and the money can only go to its owner.

| Step | Transaction |
|---|---|
| 1. A visitor's test account deposits 28.392 USDC for one of three spots | [`c9a1ad62…`](https://stellar.expert/explorer/testnet/tx/c9a1ad621a5ecbdfdfc7e79a3b129713d337fd5d8bee445fc818c2ea63377e6f) |
| 2. After the 10 minutes, the order closes. It did not reach its minimum | [`3c8b036d…`](https://stellar.expert/explorer/testnet/tx/3c8b036d6ed7182f5e40e57f3f4efd8c1fc698526835c3546f3e452fb7fb47e1) |
| 3. The whole 28.392 USDC go back to that account | [`5f6dc473…`](https://stellar.expert/explorer/testnet/tx/5f6dc47336b1fae93d629d95dbe2710b45a80e77f72ebf16526097ab868941e0) |

## The shop does not deliver

| Step | Transaction |
|---|---|
| 1. Emily deposits 20.00 and the purchase closes | [`3620d75b…`](https://stellar.expert/explorer/testnet/tx/3620d75b084717fee18d0a1a53afda94bb9993e2b53f2e1c3f11ca68d1ad1ece) |
| 2. The deadline passes and the 20.00 go back. The shop is not paid | [`5d8dac96…`](https://stellar.expert/explorer/testnet/tx/5d8dac961d132e5af25f3c579ee7815d9ff18f8774f5fd8c386c89c8f382ddb8) |

## The group does not fill up

Sarah and Mike made their deposits for a shared sheet, and nobody took the last spot. Only that sheet is canceled: the people who ordered whole sheets in the same purchase go on.

| Step | Transaction |
|---|---|
| 1. Sarah deposits 58.00 and Mike 32.00 | [`c5a49e56…`](https://stellar.expert/explorer/testnet/tx/c5a49e562444388a64b6d09d51b8afc62d58dd6b76efd2951c9bde51b56576db) |
| 2. Time runs out and the purchase closes | [`8d9983db…`](https://stellar.expert/explorer/testnet/tx/8d9983db827f9aefa39c96a80798d1832135997728524c2ae665961a5ea843ad) |
| 3. 58.00 go back to Sarah | [`4bebd393…`](https://stellar.expert/explorer/testnet/tx/4bebd393dbbbe8f82d92bd08fb6928beaf492e43d2a9a71681387604186dfb22) |
| 4. 32.00 go back to Mike | [`947dda2e…`](https://stellar.expert/explorer/testnet/tx/947dda2e829e31304098c67d21594a71d3bbb319bd03c2ac8ac9673bc859e0bc) |

## A buyer complains and the arbiter decides

Two purchases with the same complaint and opposite decisions. The buyer's steps were made on the site. The site has no screen for the arbiter: in this prototype the team holds that key and used the command line.

| Step | The arbiter refunds | The arbiter pays the shop |
|---|---|---|
| 1. The buyer deposits 20.00 | [`053a3181…`](https://stellar.expert/explorer/testnet/tx/053a3181f9878e1bf2e9867989295f6ca33906c019ff92eb78a025265a6985de) | [`16e0b089…`](https://stellar.expert/explorer/testnet/tx/16e0b0891ed8b020127f306cbc1fa548bfdf76ce4d12611c606857b58196c939) |
| 2. After the purchase closes, 5.32 go back | [`4f9dddcb…`](https://stellar.expert/explorer/testnet/tx/4f9dddcbc9ed71f845c2326c4e7da750a064c38164f8bd90a33a16de6980c7d4) | [`919c2207…`](https://stellar.expert/explorer/testnet/tx/919c22070ccf82b2fb71465dafe3f14ac0d59842c0ee6b3ce731e3f9c784b50a) |
| 3. The shop says the order is ready | [`c8c6423c…`](https://stellar.expert/explorer/testnet/tx/c8c6423c70e8354fe65ccbbff570af869d2354f5eb3d6baebc2750c5ab89cdf2) | [`c08a533b…`](https://stellar.expert/explorer/testnet/tx/c08a533bb0e1e3f128c360d6f4b0cdea06c58b36ff2765ce6aa6c5868af463ff) |
| 4. The buyer reports a problem, and the payment stops | [`5b2a0a8d…`](https://stellar.expert/explorer/testnet/tx/5b2a0a8de94cdd707c9fabeb5f6d8458fbacdec11df2a9af90b6ecfc8b17aa61) | [`01210553…`](https://stellar.expert/explorer/testnet/tx/01210553c8a23a5e9a3091a19fdf4de74ec9cfeb549885702bcbfd3b2ced1a3e) |
| 5. The arbiter decides | [`e0952cf6…`](https://stellar.expert/explorer/testnet/tx/e0952cf66ebee8461315946e7eb80356462b2a26d806cd9cb75e3e65449321b8) | [`1665d455…`](https://stellar.expert/explorer/testnet/tx/1665d45541b174809673ef394c07263f631242f54f6a0c313e2ed5b71fbe549c): shop 5.99, workshop 7.56 |
| 6. The other 14.68 go back to the buyer | [`e88ea9b0…`](https://stellar.expert/explorer/testnet/tx/e88ea9b001db316e81c5ce841ea77acffb8df1c89d99c94cb9b2eac01b489b79) | |

## Nobody answers a complaint

The arbiter could also say nothing. The contract gives them a deadline to answer, and after that the buyer gets the money back. In the demo that takes about a month, so we published another purchase where the whole wait is ten minutes, all from the command line. In it a buyer asks for one whole unit and deposits up to 4.00.

| Step | Transaction |
|---|---|
| 1. A purchase is published. The contract gives the buyer five minutes to report a problem and the arbiter five to answer | [`4770e293…`](https://stellar.expert/explorer/testnet/tx/4770e293912431ee22f28627433ea66da01c53d5191232eb9eb02968c6af6488) |
| 2. The buyer deposits 4.00 | [`07bdf541…`](https://stellar.expert/explorer/testnet/tx/07bdf5412f699ddf18a41c22da9e790cf293c6526e6bcd608546f4319953d4f7) |
| 3. The purchase closes. The unit costs 3.12 | [`c46fa289…`](https://stellar.expert/explorer/testnet/tx/c46fa289b4653a056ebaca4bc510e9e13b08f7e6732aeb0656fed1135d21eac0) |
| 4. The shop says the order is ready | [`37aa2904…`](https://stellar.expert/explorer/testnet/tx/37aa290430c381c2a9ece9ec1f14459a8e97637ca721f24a19450cd4c324b104) |
| 5. The buyer reports a problem, and the payment stops | [`cc1b4191…`](https://stellar.expert/explorer/testnet/tx/cc1b41914f25144951f1b1f0b0ef46c379995f03624d2741fa015090a5be4103) |
| 6. The 0.88 that was not spent goes back right away | [`8dd7871f…`](https://stellar.expert/explorer/testnet/tx/8dd7871fca687b5e5e1280ff52879ffbcc780ca4fbbf5f96b26bb797507275f2) |
| 7. The buyer asks for the other 3.12 before the time is over | The contract refuses it, so there is no transaction |
| 8. Ten minutes later, nobody has answered. The 3.12 go back to the buyer | [`666158ea…`](https://stellar.expert/explorer/testnet/tx/666158ea6011c60ee09ddf8342fcb3ae66336c86805e352d02981d8a879bb0dc) |

It protects the buyer when the arbiter fails, and it has a cost: someone who complains without a reason gets the money back too. A real service needs an arbiter who answers.

## Taking money back without our site

If our site disappears, the money does not. The refund [`5f6dc473…`](https://stellar.expert/explorer/testnet/tx/5f6dc47336b1fae93d629d95dbe2710b45a80e77f72ebf16526097ab868941e0) was sent by an account with no role in that order and **the 28.392 still went to the buyer**. We sent another one, [`e88ea9b0…`](https://stellar.expert/explorer/testnet/tx/e88ea9b001db316e81c5ce841ea77acffb8df1c89d99c94cb9b2eac01b489b79), with the Stellar CLI from our arbiter's account and its 14.68 went to the buyer too. The contract does not let whoever asks choose where the money goes.

```sh
stellar contract invoke --network testnet --source <any account with test XLM> \
  --id CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ \
  -- claim --id <purchase> --buyer <the buyer's address>
```

It works once the purchase is closed and there is something to give back. If its closing date passed and nobody closed it, `claim` answers `NotSettled`. Anyone can close it first with the same command and this last line:

```sh
  -- settle --id <purchase>
```

## An AI agent buys with x402

The agent used the `@x402/fetch` client with its cap per payment raised from 1 dollar to 20 USDC, and what [`/api/agents`](https://nestramarket.vercel.app/api/agents) says. Nothing else. Our server was the x402 facilitator. [The same buyer as a recipe](agents.md#a-buyer-in-twenty-lines).

| Step | Transaction |
|---|---|
| 1. It asks for the order without paying | The server answers `402 Payment Required` |
| 2. It pays 20.00 USDC to a mailbox that belongs to that order | [`9dd33fb3…`](https://stellar.expert/explorer/testnet/tx/9dd33fb3ba63185d971be70151a245931f177156e9b06d97e736baae68ecdeb5) |
| 3. The gate checks the payment and takes the spot | [`86aabe95…`](https://stellar.expert/explorer/testnet/tx/86aabe95f0b8a6b3f93e1863f6f0d0196bbc02d9356f1e81f897fd15b791ca02) |
| 4. The change, 5.32 USDC, goes back to the agent | [`a951facd…`](https://stellar.expert/explorer/testnet/tx/a951facd9735ac764353293dcbb3c7adfe902ca6a1943c7dca7b48585118e28c) |
| 5. The person confirms the pickup with a fingerprint simulated by the browser, and the shop is paid | [`e5c7d88d…`](https://stellar.expert/explorer/testnet/tx/e5c7d88d72a36661aee2c82eb1ab95f0b7168f8bc5e39e21cc343ff8335586c4) |

The order's own contract: [`CB7AWFOHUDH6M2GYQOG77YFRZSOBYN2D7SERDJNGACCDQCAF26LBUK46`](https://stellar.expert/explorer/testnet/contract/CB7AWFOHUDH6M2GYQOG77YFRZSOBYN2D7SERDJNGACCDQCAF26LBUK46).

## An AI agent buys within a limit

One fingerprint lets the agent spend up to 30.00 USDC in this shop. After that it signs on its own, with its own key, and the money goes straight from the person's account to the order. In this demo the page runs the agent.

| Step | Transaction |
|---|---|
| 1. The person gives the permission: 30.00 USDC, 7 days, one shop | [`31ad9b33…`](https://stellar.expert/explorer/testnet/tx/31ad9b33f1a5e1eada9fdd2b32c681dd33dc6d92a1db2151526b8d89cf421b92) |
| 2. The agent takes the last spot. It sets aside 20.00, so 10.00 are left | [`18345fee…`](https://stellar.expert/explorer/testnet/tx/18345feec05b09938641fc71139d4c4238575e223cf3a190b826f9464980daee) |
| 3. It tries to buy another one, which needs 20.00 | The permit contract refuses it when the call is simulated, before anything is sent. There is no transaction and no money moves. Under it the USDC allowance is also down to 10.00 |
| 4. The person confirms the pickup with a fingerprint, and the shop is paid | [`bab07a24…`](https://stellar.expert/explorer/testnet/tx/bab07a24b1a43715186a9b194484576441cfc7359b773f8573648c6f126b54bf) |
| 5. The person removes the permission | [`0337a463…`](https://stellar.expert/explorer/testnet/tx/0337a463513a46f7a0dfb5ecdb8cfa60bd351b74daeb60df2522da5b7caea9f0) |

The order's own contract: [`CCF35SW2VZZSZ25JSZ6VIWHE6DKSKO4WG4XC6W62Q6IK63JSAZF52BQ3`](https://stellar.expert/explorer/testnet/contract/CCF35SW2VZZSZ25JSZ6VIWHE6DKSKO4WG4XC6W62Q6IK63JSAZF52BQ3).

## The code here is the code on Stellar

GitHub does this check: it builds the six contracts from this source and compares them with the ones people use. [See the runs](https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml). GitHub asks you to sign in to read the details, so these are the hashes it compares, the same as in [`deployments/testnet.json`](../deployments/testnet.json):

| Contract | What it is | SHA-256 |
|---|---|---|
| `nestra` | The purchase | `1bfc9d07a2fc23a1ab3201e25f2a5d2b49604b8f96d921e00a4a71eb6bc2bd01` |
| `gate` | Creates the mailbox of each agent's order | `3da6ae3a00948a77b20565c62f5f826ba7068516e49325b0d394d91a04a39a97` |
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

Both lines should say `1bfc9d07a2fc23a1ab3201e25f2a5d2b49604b8f96d921e00a4a71eb6bc2bd01`. The gate says which mailbox it uses if you call its `get_setup`. The build uses the versions pinned in `Cargo.lock`, Rust 1.99.1 and the Stellar CLI 30.0.1.
