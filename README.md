<p align="center"><img src="docs/images/logo.png" width="104" alt="NESTRA"></p>
<h1 align="center">NESTRA</h1>
<p align="center"><b>Buy together. Pay only for your part.</b></p>
<p align="center"><b>One small piece can unlock a lower price for everyone.</b><br>Buy what you need. Better prices. Less waste.</p>
<p align="center">
  <a href="https://nestramarket.vercel.app"><img alt="Try the demo" src="https://img.shields.io/badge/Try_the_demo-6A1528?style=for-the-badge"></a>&nbsp;
  <a href="https://nestramarket.vercel.app/video/nestra-demo-en.mp4"><img alt="Watch the video" src="https://img.shields.io/badge/Watch_the_video-1B1B1D?style=for-the-badge"></a>&nbsp;
  <a href="docs/technical-overview.md"><img alt="Technical overview" src="https://img.shields.io/badge/Technical_overview-1B1B1D?style=for-the-badge"></a>
</p>
<p align="center">
  <a href="https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml"><img alt="The contracts on Stellar are built from this code" src="https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-1B1B1D"></a>
  <a href="https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ"><img alt="The contract on Stellar testnet" src="https://img.shields.io/badge/contract-on_Stellar_testnet-6A1528"></a>
</p>

**You need a piece of wood the size of a tray. The shop sells boards bigger than a door.** You pay for the whole board, it does not fit in your car and the rest ends up behind a closet. With NESTRA several people buy that board together. Each one makes one trip, takes home only their piece and pays only for that.

**In our demo you play Emily. Her piece, already cut, costs 14.68.**

| Instead of | It costs | Emily pays |
|---|---:|---:|
| The whole board | 43.68 | **66% less** |
| The same piece cut on its own | 22.00 | **33% less** |

*Test USDC and made-up prices. The 14.68 and the 43.68 include our 4% fee. The whole board comes uncut, at the group's price before it drops. The board of the demo is 1.20 × 0.80 m and her piece is about 15% of it. [All the conditions](docs/business-model.md#what-you-gain-is-more-than-the-discount).*

**No stranger holds your money.** It waits in a contract on Stellar and we have no key to take it. If the group does not fill up you can take it all back.

**Why one small piece lowers everybody's price.** Shops call the board a **sheet** and one person's part is a **spot**. Two companies buy two sheets each. Sarah and Mike share the fifth and Emily takes its last spot. Now that sheet is full, so it counts as number 5 and this shop's lower price starts there. Each company goes from 87.36 to 81.12 and together they save 12.48. The price does not drop each time somebody joins. It drops when a full sheet reaches one of the shop's price steps.

## Judge this in 60 seconds

No wallet, registration or real money. Open **[the last spot](https://nestramarket.vercel.app/?lang=en#/last-spot)** and tap these buttons. Test network slow or down? Use [the simulation](https://nestramarket.vercel.app/?simulation&lang=en#/last-spot) and start at step 2.

| Tap | You see |
|---|---|
| 1. **Try it without an account** | A test account with test money |
| 2. **Deposit 20.00 USDC** | The 5th sheet is full and the price drops |
| 3. **See my order**, then **Close the group order** | The final price is fixed |
| 4. **Get 5.32 USDC back** | You take back what you did not spend |
| 5. **Play the shop and say it’s ready**, then **I picked it up** | The shop and the workshop are paid. **Check it on Stellar** has a link for each step |

![One open spot, the full sheet with a lower price and where the money went](docs/images/last-spot.png)

*Screens of the simulation with made-up people and prices. In the live demo each step is a real transaction.*

With more time ([full guide](docs/test-guide.md)):

- **[Watch it run by itself](https://nestramarket.vercel.app/?lang=en#/judge)** and tap **Start**. A program plays one order that works and one that fails.
- **[What if something goes wrong?](https://nestramarket.vercel.app/?lang=en#/what-if)** Tap **Let the shop miss the deadline**. Emily gets her 20.00 back and the shop is not paid.
- **[Try to cheat](https://nestramarket.vercel.app/?lang=en#/cheat)** and tap **Try the six**. The live contract refuses each one and says why.
- **[Cut](https://nestramarket.vercel.app/?lang=en#/cut).** Enter your pieces, go to **Share sheet** and tap **Open this sheet on Stellar testnet**. A second account takes the rest if you open your link in a private window.

## What is real and what is simulated

| Real, on Stellar testnet | Simulated |
|---|---|
| Deposits, refunds and payments in the last spot, **Cut**, **Watch it run by itself** and **What if something goes wrong?** | People, shops, workshops, demo prices and the notice that the goods are ready |
| The limit you give an agent | **Bulk** and **Explore**, except the last spot at Taller Norte |

All the money is test money. No shop has agreed to anything yet. **Inspire** is a specialised assistant. It suggests what to make with your material from the 42 ideas we wrote and from an AI. It only shows what fits in your piece. Its pictures of materials and finished objects are 3D renders. The photo of VÉRTICE below is real. [Known limits](docs/technical-overview.md#known-limits).

## Verify the evidence

- **Demo.** [nestramarket.vercel.app](https://nestramarket.vercel.app)
- **Main contract.** [`CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) holds the money.
- **One finished order.** [deposit](https://stellar.expert/explorer/testnet/tx/b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed) → [close](https://stellar.expert/explorer/testnet/tx/ff8cf1d488b94062d847e31b523f622fbeed15de0fe009513201da5e899ae2c6) → [5.32 back](https://stellar.expert/explorer/testnet/tx/ba01e527bb55b03ec52b644023c1e15a7ca4b898d7c78a78f517a94ad08fe26c) → [shop ready](https://stellar.expert/explorer/testnet/tx/1210d8a9654f432db5bbc48e54ade7722c80db62541ad61094fd54efeb602820) → [pickup](https://stellar.expert/explorer/testnet/tx/2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc). USDC has 7 decimals and we show two. Stellar Expert writes the 5.32 as `53152000`, which is 5.3152.
- **Six contracts and four fixed addresses.** Each contract has one job and the main one is enough for a purchase. [Demo](https://stellar.expert/explorer/testnet/contract/CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ) prepares each visit, [Gate](https://stellar.expert/explorer/testnet/contract/CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ) receives the orders that agents pay with x402 and [Permit](https://stellar.expert/explorer/testnet/contract/CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX) keeps the limit you give your agent. The other two get a new address each time. Mailbox has one for each agent order and Person has one for each automatic buyer. [What each one does](docs/architecture.md#the-contracts).
- **One command.** It tries to cheat the live contract in ten ways and gets ten refusals. It needs only Node 22 or newer. Stellar's simulator runs the calls, so nothing is signed or sent. A line with `??` means that the network did not answer, so run it again. Some of its lines:

```text
$ node scripts/judge.mjs
  ok    nestra, which holds the money: 1bfc9d07…
  ok    20.00 went in, 5.32 came back, so Emily paid 14.68
  ok    Take the same money back twice: refused, error 108 NothingToClaim. The same call worked once, in ba01e527…
  ok    Take the free spot with the money of somebody who did not sign: refused, Error(Auth, InvalidAction). With the signature taken as given it says yes
26 ok, 0 FAIL, 0 could not be checked, 1 skipped. It took 1 seconds.
```

After `npm ci` in `web` it also compares what the contract holds with what it owes. The difference was 0 on 25 December 2026.

| Criterion | More proof |
|---|---|
| **Working product** (30) | [CI](https://github.com/jfacundoayala/nestra/actions/runs/51842942887) played the demo on its own Stellar network at commit `2ee6406` |
| **Innovation** (25) | [Group buying for materials that get cut](#what-is-new). A full shared sheet counts as one unit of a bigger order. It is made to take blockchain to [shops and workshops](#blockchain-for-the-real-economy). [The rule](contracts/nestra/src/lib.rs#L324-L341) and [its test](contracts/nestra/src/test.rs#L768) |
| **Real market** (25) | A calculated [17.5% to 41% less](#does-it-save-with-real-prices) than the same piece cut alone, at published prices. [Our cofounder lived the problem](#the-problem). [Why now](#why-now-and-why-here) and [why us](#team) |
| **Code quality** (20) | The tests caught 149 of the [151 faults we put in the contracts](docs/audits/broken-rules.md) and another check covers the other two. GitHub [matched the six contracts on testnet with this code](https://github.com/jfacundoayala/nestra/actions/runs/51842942854) |

## The problem

Our cofounder Lucía needed wood for a university project and had to buy a whole board. Close to half was left over and is still at her home. One place sold it, another cut it and both were far away. We recall about 70,000 Argentine pesos (ARS) for the wood and 50,000 for transport. Her team built this with it.

<img src="docs/images/vertice.jpg" width="220" alt="VÉRTICE, a small wooden work table with a green drawer and green legs">

She asked four people, three of them her teammates. One [wrote](docs/field-notes.md#what-lucía-asked-other-students) "I had to buy the whole board" (translated). Makers already split sheets by hand in [Austin](https://yo.asmbly.org/t/14462), [Vancouver](https://talk.vanhack.ca/t/acrylic-sheet-group-buy/11538) and [London](https://discourse.southlondonmakerspace.org/t/buying-wood-gang-up/24887/11). One attempt [found nobody](https://community.glowforge.com/t/split-cost-of-gold-mirror-cast-acrylic-1-8/90736).

In one furniture factory in Ecuador [19% of the chipboard](docs/business-model.md#how-much-of-a-board-is-wasted) did not become a part, counting reusable offcuts.

**Why not just buy a part?** In 17 of the 24 shops we found that publish both prices a part always costs more per square metre. In 4 it never does and in 3 it depends. Three of the 52 shops we read [sell only whole sheets](docs/business-model.md#buying-only-a-part-costs-more-per-square-metre).

### Does it save with real prices?

At prices Argentine shops publish a quarter of a full shared sheet would cost **17.5% to 41% less** than the same piece cut alone. It is a calculation without delivery, not a measured saving. [`python scripts/prices.py`](scripts/prices.py) repeats it.

| A quarter of a sheet, cutting and fee included | Cut alone | With NESTRA | Less |
|---|---:|---:|---:|
| MDF (pressed wood) 5.5 mm | ARS 22,423 | **ARS 13,221** | **41%** |
| Melamine board 18 mm | ARS 36,278 | **ARS 29,534** | **18.6%** |
| The same melamine in a made-up group of 10 sheets | ARS 36,278 | **ARS 27,016** | **25.5%** |
| MDF 18 mm | ARS 33,292 | **ARS 27,462** | **17.5%** |

**Against the whole sheet.** The 5.5 mm MDF costs ARS 34,099 a sheet and your quarter ARS 13,221, which is 61% less. Each m² costs more (ARS 11,432 against 7,167) but you skip 3.60 m² you did not need.

## Blockchain for the real economy

**NESTRA is made to take blockchain to board shops, cutting workshops and the people who buy from them.** Payments, wallets and finance are the most common and typical subjects of this hackathon. That is natural, because they are the base of decentralized finance. NESTRA builds on that same base. Orders are paid in USDC and a contract holds the money. What we add is a different place to use it, which is buying materials.

**This is our position.** Blockchain will reach the real economy when it also solves problems that people have in their daily work.

- **New places.** We come from Chaco. With Corrientes, Formosa and Misiones it forms the northeast of Argentina. We see [a big opportunity](docs/pilot.md#why-here) in regions like ours.
- **New trades.** Board shops, cutting workshops, carpenters and design students can be part of decentralized finance. We want them inside the chain of value and not as an audience.
- **A role for each one.** The shop sells a full sheet, the workshop cuts it and each buyer takes a part. The contract holds the money and pays each one for their work. Nobody has to learn what DeFi is.

No shop has agreed yet. [The pilot](docs/pilot.md) is how we would find out if we are right.

### Why now, and why here

**The northeast of Argentina is changing and we want blockchain to be part of that change from the start.** We see a new generation finding its place in society, in companies and in the state. We are part of it. We think this is the moment to bring Stellar, digital dollars and new ways to buy and sell to this side of the country.

- **It is young.** The median age is 28 to 30 in our four provinces and 32 in the whole country ([2022 census](https://www.indec.gob.ar/ftp/cuadros/poblacion/censo2022_indicadores_demograficos.pdf)).
- **It sells more to the world.** Exports from the region grew 20.9% in 2025 and those of the whole country 9.3% ([national statistics office](https://www.indec.gob.ar/uploads/informesdeprensa/opex_03_26929F77A2CA.pdf)).
- **It invests in technology.** The public university and the government of Corrientes opened [a technology park](https://aldiachaco.com.ar/index.php/2025/08/23/inauguran-parque-tecnologico-unne-gobierno-de-corrientes-como-apuesta-al-desarrollo-regional/) in 2025. A year later it reported [more than 30 active projects](https://www.ellitoral.com.ar/sociedad/2026-8-25-17-38-0-el-parque-tecnologico-corrientes-celebro-su-primer-ano-con-mas-de-30-proyectos-en-desarrollo). In 2026 Chaco chose [28 technology projects out of 155](https://iccti.chaco.gob.ar/2026/08/14/28-emprendimientos-tecnologicos-chaquenos-iniciaron-su-preincubacion-con-una-inversion-total-provincial-de-182-millones/) and signed an agreement to [train its public workers in AI](https://chaco.gob.ar/noticia-chaco-y-la-uba-avanzan-en-la-capacitacion-de-agentes-publicos-en-inteligencia-artificial-2026-09-30-14-07).

**The growth is not even.** Chaco's economy [barely grew in 2025](https://dipiet.chaco.gob.ar/uploads/series-historicas/2025-iv-pbg.xlsx) and in the first half of 2026 the region's exports [grew less than the country's](https://biblioteca.indec.gob.ar/bases/minde/opex_09_26.pdf). That is one more reason to help people and workshops pay less for materials.

**What AI and web3 add.** AI helps a small team build and lets an agent buy for you within a limit. A contract on Stellar lets people who do not know each other put money together. In NESTRA nobody can change its rules. We believe that together they can speed up finance, innovation and development in the region. [The data and its limits](docs/pilot.md#why-here).

## What is new

**Buy what you need. Better prices. Less waste.** NESTRA is group buying for materials that shops sell in big sizes. People buy together and pay less. What one person does not need goes to somebody else in the group instead of being wasted.

**Group buying is a well-known idea but not such a common one to build.** We chose it because it starts from something people do in everyday life, which is buying materials. We also give it our own turn. Usually everybody in the group gets the same thing and in NESTRA each person can take a part of a different size. When a shared sheet is full it counts as one unit of a bigger order. That is how one small piece can lower the price for people they never met.

We looked for similar ideas in this hackathon and on Stellar and we tell [what we found](docs/technical-overview.md#what-is-new). This command searches the list of today.

```sh
node scripts/unique.mjs
```

Circuit-board makers already [pool strangers' orders on one panel](https://www.eurocircuits.com/blog/the-history-of-order-pooling/). NESTRA brings that idea to wood, stone and acrylic, with the shop's quantity price and a contract holding the money.

## Why a blockchain, and why Stellar

**The hard part is who holds the money.** Strangers pay before anyone knows if the group will fill up. **Nobody has a key to take it or change the rules, not even us.**

| | Payment app and group chat | NESTRA's contract |
|---|---|---|
| Who can take the money | Whoever collects it | Only the people in the next table |
| The group does not fill up | Somebody refunds one by one | Each one takes it back, [even without our site](docs/transactions.md#taking-money-back-without-our-site) |

### Where your money goes

It is never automatic. You ask with a button and your money can only go to you. Nothing comes back before the order closes, even if you change your mind.

| What happened | Who gets the money | Proof |
|---|---|---|
| You confirm the pickup | The shop and the workshop. Our fee waits in the contract | [Payment](https://stellar.expert/explorer/testnet/tx/2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc) |
| The final price is below your deposit | You, the difference | [Refund](https://stellar.expert/explorer/testnet/tx/ba01e527bb55b03ec52b644023c1e15a7ca4b898d7c78a78f517a94ad08fe26c) |
| The group misses the shop's minimum or the shop is late | Each buyer, all of it | [No group](https://stellar.expert/explorer/testnet/tx/5f6dc47336b1fae93d629d95dbe2710b45a80e77f72ebf16526097ab868941e0), [late shop](https://stellar.expert/explorer/testnet/tx/5d8dac961d132e5af25f3c579ee7815d9ff18f8774f5fd8c386c89c8f382ddb8) |
| Your shared sheet still has an open spot | Each person on that sheet, all of it. The rest of the order can go on | [Refund](https://stellar.expert/explorer/testnet/tx/4bebd393dbbbe8f82d92bd08fb6928beaf492e43d2a9a71681387604186dfb22) |
| You report a problem before the deadline | Frozen until an arbiter refunds you or pays the shop and the workshop | [Refund](https://stellar.expert/explorer/testnet/tx/e88ea9b001db316e81c5ce841ea77acffb8df1c89d99c94cb9b2eac01b489b79), [payment](https://stellar.expert/explorer/testnet/tx/1665d45541b174809673ef394c07263f631242f54f6a0c313e2ed5b71fbe549c) |
| The arbiter never answers | You, everything you paid | [Refund](https://stellar.expert/explorer/testnet/tx/666158ea6011c60ee09ddf8342fcb3ae66336c86805e352d02981d8a879bb0dc) |
| The shop says it is ready and you stay silent past the deadline | The shop and the workshop, even if nothing came | [Test](contracts/nestra/src/test.rs#L176) |

On the test network our team is the arbiter. That [has to change before mainnet](#path-to-mainnet). [Every rule and deadline](docs/contract.md).

### Why Stellar

- **Low cost.** The five steps of the finished order above cost [0.035 XLM in fees](docs/business-model.md#what-it-costs-to-run), less than one US cent. This is what that run cost and not a fixed price. Another run cost 0.015. Opening the account is extra. [The full answer, with the costs and who pays them](docs/why-stellar.md).
- **A stable amount.** Circle issues USDC [on Stellar itself](https://developers.stellar.org/docs/tokens/cross-chain-transfers), so a deposit can wait for days in dollars.
- **No secret words.** The account opens with a fingerprint or face. We tested it in desktop browsers with a simulated fingerprint. Real phones are [still to be tested](docs/roadmap.md#finish-what-is-open).
- **New on Stellar in 2026.** NESTRA uses three pieces that went live this year. With [Protocol 26](https://developers.stellar.org/docs/tokens/stellar-asset-contract#creating-trustlines-from-a-contract) a new test account can receive USDC and get its order ready [in one transaction](https://stellar.expert/explorer/testnet/tx/1f62bc08cfdbb8327d584872140490164d7b9cd8307bf71853528ae735e2707a). With [Protocol 27](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0071-02.md) each fingerprint approval also signs the address of its account. With [x402 on Stellar](https://stellar.org/blog/foundation-news/x402-on-stellar) an outside agent can pay its deposit with no network fee.

**A small extra.** Your own AI agent can take the last spot while you sleep, with a budget you sign or with x402 from its own test USDC. NESTRA has no agent of its own. The demo's practice agent is a program and not an AI. [Agents](docs/agents.md).

## Who it is for

Anyone who needs less than shops sell at a time. The same contract works for wood, acrylic (a hard plastic), stone, glass, metal, fabric and leather. We want to start with the students of Industrial Design, Graphic Design and Architecture at UNNE in Resistencia, Argentina. Their school has [5,453 students](https://www.unne.edu.ar/wp-content/uploads/Estudiantes2025.pdf), 364 of them in Industrial Design. Small workshops come next.

**Our first pilot.** It brings together 12 of those students for 30 days, enough for three sheets of 4. It is planned for after the hackathon. [How it would work](docs/pilot.md). Lucía's three teammates and one person outside the team told her they would use NESTRA. [Field notes](docs/field-notes.md#what-they-said-about-nestra).

**Why a shop would join.** It sells a full sheet to people who today would not buy one. The money is deposited before it cuts, no leftover stays in the shop and it gets paid at the pickup. [The reasons and the limits](docs/business-model.md#why-would-a-shop-say-yes).

**How we earn.** 4% from the buyer and 4% from the seller, only when an order is paid. [Business model](docs/business-model.md).

## Path to mainnet

None of this is built yet. Real money comes only after the pilot. [Roadmap](docs/roadmap.md#stages).

- **Outside review.** A security audit by an outside team and a legal review.
- **A new contract.** It has an independent arbiter and more time to report a problem.
- **Network fees paid for the buyer.** Today a throwaway account in the browser pays them with test money. Real buyers need a service that pays them.
- **Pesos.** People pay in pesos through a licensed partner and never see USDC. We have no agreement with any partner.

## How to run it

You need Node 24 and no keys.

```sh
cd web && npm ci && npm run dev
```

It prints a local address, usually `http://localhost:5173`. If yours has another number use that one. Open `http://localhost:5173/#/last-spot` and tap **Try it without an account**. The page talks to the contracts already on Stellar testnet, so it needs internet. To watch one order that works and one that fails, open `#/judge` and tap **Start**. Add `?simulation` before the `#` to use no network. There the first button is **Deposit 20.00 USDC**, because no account is needed.

## Tests

The web tests need Node 24 and the contract tests need Rust 1.99.1.

```sh
(cd web && npm ci && npm test)
(cd contracts/nestra && cargo test --locked)
```

The main contract has 81 tests and all the contracts have 114 passing tests, plus 1 ignored. The web has 1,181 unit tests and 108 simulated browser tests. CI repeats them on every push. The 33 tests of the other contracts need `sh contracts/build.sh` first, with Stellar CLI 30.0.1. [All the commands](docs/testing.md) · [Every claim with its proof](docs/claims.md)

## AI and prior work

All the code in this repository was written during Stellar Hacks: Full Orbit. We started on 21 December 2026. Public history starts on 23 December 2026 with [commit `4e8ac20`](https://github.com/jfacundoayala/nestra/commit/4e8ac200951416666ab59fedb2218f57ae2f0a0b).

Lucía Paz and Juan Facundo Ayala made NESTRA with the help of AI tools. We used Claude Code, Codex, Grok Bot, Grok Build and [Stellar Raven](https://raven.stellar.org/playground). We decided what to build and we approved every publication and every deployment.

**What Raven changed in NESTRA.** It helped us check what already existed on Stellar before choosing the idea. It answered how long a USDC allowance lasts, which became the limit you give an agent. It showed how to find a returning fingerprint account without depending on an indexer. It is also where our plan to [pay in pesos](docs/roadmap.md#from-pesos-to-usdc-and-back) started.

NESTRA follows a web prototype Lucía made, whose code is not here. She designed the logo, colors, type and screens and composed the picture of materials of the home page. The picture itself is a 3D render. [Brand files](docs/brand).

## Team

**Lucía Paz and Juan Facundo Ayala have built NESTRA together since day one.** We are two students from Resistencia, Chaco.

- **Lucía Paz** studies Industrial Design and Business Administration. She brought the idea after having this problem with her own materials for university. She is the creative side of the team and leads design, graphics, product and sales.
- **Juan Facundo Ayala** studies Law. He leads the engineering and all the technical side and works on product and sales. He is a Stellar Ambassador and founded [chaco.dev](https://chaco.dev.ar), a developer community in Chaco.

**Why us.** One of us lived the problem and together we are building the solution. Industrial Design, Graphic Design and Architecture students buy materials for their projects, so the first people we want to reach study next to Lucía. We divide the work and talk about every decision. In December 2026 another project of ours was selected for an Instaward from the Stellar Argentina chapter. It is [UMBRAL](https://github.com/jfacundoayala/umbral).

[Hard questions](docs/questions.md) · [Glossary](docs/glossary.md) · [Docs index](docs/README.md) · [Third-party code](THIRD_PARTY.md)
