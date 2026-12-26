# Glossary

What each NESTRA word means. The page speaks Spanish and English, so each entry gives the word in both, the name the code uses and what it is easily confused with. The page has [a shorter version](https://nestramarket.vercel.app/#/glossary) for buyers.

**In one line:** a **shop** opens a **group order**, several people take a **spot** on a **shared sheet**, a **contract** holds their **deposits**, and each one gets a **piece** at a lower **final price**.

- [The group order](#the-group-order)
- [The material](#the-material)
- [The people](#the-people)
- [The money](#the-money)
- [Stellar and accounts](#stellar-and-accounts)
- [AI agents](#ai-agents)
- [Words that look alike](#words-that-look-alike)

## The group order

| Term | In Spanish | In the code | What it is | What it is not |
|---|---|---|---|---|
| **Group order** | Compra, compra en grupo | `Campaign`, `create`. In the agent API, `purchase` is its number | What a shop opens and several people join. More units can mean a lower price for everyone. The shop sets price steps, and a shared sheet counts as one unit only when all its spots are paid. | My order, which is one person's part of it |
| **Order**, my order | Mi compra, pedido | `Order` for whole sheets, `Seat` for one spot | What one person buys inside a group order, from the deposit to the pickup. | The group order |
| **Join** | Sumarse | `join` for whole units, `take` for one spot | Enter a group order by making a deposit. Each account joins once, and cannot leave before the order closes. | Creating an account |
| **Spot**, open spot, last spot | Lugar, lugar libre, último lugar | `Seat`, `SeatPlan` | One piece of a shared sheet, reserved and paid by one person. It is that person's place on the sheet, with its own share of the price and its own cutting. It is open until someone deposits for it, unless the workshop keeps it for one account. | The piece, which is the material you take home |
| **Full** | Completa | `complete` | A shared sheet is full when every spot has its deposit. Only then does it count in the group order. | A sheet covered to the edge, or a sold-out group order, which the code calls `Error::Full` |
| **Price step** | Escalón de precio | `Tier` | A number of units that gives a certain price per unit. In the example, 42 USDC from 3 sheets and 39 from 5, before the service fee. | One of the steps of an order |
| **Minimum** | Mínimo | `min_qty` of the first `Tier` | The smallest number of units the group order needs. Below it nobody buys, and everyone can take their money back. | The most one buyer can order, `max_per_buyer` |
| **Closing date** | Fecha de cierre | `deadline` | The last moment to join. The shop sets it at the start, and nobody can change it. | The shop's deadline to have the goods ready |
| **Close** | Cerrar la compra | `settle` | End the group order and fix its result: the final price, or a full refund if it did not reach the minimum. Anyone can do it after the closing date, or earlier if everything was sold. | Canceling, or paying the shop |
| **Ready** | Aviso del comercio | `deliver`, up to `deliver_by` | The shop says, once and for everyone, that the goods can be picked up. If it misses its deadline, everyone can get the whole deposit back. | Home delivery, or proof that the goods are there |
| **Pickup** | Retiro | `confirm` | You collect your piece, check it and tap **I picked it up**. That pays the shop and the workshop for your order, and cannot be undone. | Home delivery |
| **Report a problem** | Avisar un problema | `dispute` | Say that something is wrong with your order, after the shop says it is ready. The payment for your order stops until the arbiter decides. The other orders go on. | Canceling. If it is solved, you can still confirm |
| **Time to report a problem** | Tiempo para reclamar | `review_secs`, `review_until` | It starts when the shop says the goods are ready. If a buyer says nothing before it ends, anyone can start the payment to the shop. It is never counted from before the closing date. | The shop's deadline |
| **Canceled** | Compra deshecha | `OrderState::Refunded`, `Status::Failed` | The order ended without paying the shop, and the buyer can get the whole deposit back. | A button the buyer can press |

## The material

**Board, sheet or slab.** In Spanish these three are all *placa*. In English we use three words, always the same way. Fabric and leather have words of their own.

| We say | For | Example |
|---|---|---|
| **Board** | A flat piece of wood, in everyday words. We use it to tell the problem | She bought a whole board |
| **Sheet** | One unit of any flat material that a shop sells and several people share. It is the word of the page and of the rules | One spot on a shared sheet of MDF |
| **Slab** | Marble and granite only | A shared slab of marble |
| **Length**, *paño* in Spanish | Denim, faux leather and vinyl tarpaulin, which come on a roll | One spot on a shared length of denim |
| **Useful rectangle**, *rectángulo útil* in Spanish | Leather only | One spot on the useful rectangle of a hide |

Some materials carry *board* or *sheet* in their own name, such as melamine board or aluminium sheet. Tiles are sold in a **box**.

| Term | In Spanish | In the code | What it is | What it is not |
|---|---|---|---|---|
| **Sheet** | Placa. In everyday words, *tabla* | One unit of `qty` and `stock` | The large flat board of MDF, wood or acrylic as the shop sells it, up to 1.83 × 2.75 m, bigger than a door. It does not fit in a car. The sheet of the demo, MDF of 1200 × 800 mm, is a small example. For stone the word is slab. | A sheet of paper, or a spreadsheet |
| **Length** | Paño | `unitOf`, `LENGTH` | The part cut from a roll of fabric, faux leather or tarpaulin that several people share. It counts as one unit, as a sheet does. | The whole roll |
| **Useful rectangle** | Rectángulo útil | `unitOf`, `HIDE` | The straight part marked inside half a hide. It is the only part that people share, because a hide has an irregular outline and is not even all over. | The whole hide |
| **Cut** | Corte | `work` is its price | What turns a sheet into pieces. You cannot do it at home, so a workshop does it on a big saw. A shop that sells one loose piece charges extra for the cut. | The cutting plan, which is the drawing |
| **Whole sheet** | Placa entera | `Order.qty` | A sheet that one buyer orders complete and uncut. | A full sheet, which is shared and has all its spots taken |
| **Shared sheet** | Placa compartida | `Shared`, `open_shared` | One sheet divided among 2 to 6 people. It counts as one unit of the group order once it is full. | A sheet cut by the buyers themselves |
| **Piece** | Pieza | `Piece` | A rectangle of material cut from a sheet. | The spot, or a part of an object |
| **Part** | Parte | `Idea.versions` | In Inspire, one of the shapes that make an object, such as the side of a box. | The piece a person buys |
| **Bought alone** | Pieza suelta | `alone` in `savings.ts` | The same piece bought from a shop without a group. We compare our price with it. | The last piece left |
| **Leftover piece** | Sobrante | `offcut` | Useful material left after another job. Woodworkers call it an offcut. Offering one is a simulation today. | A piece cut to order |
| **Cutting plan** | Plano de corte | `pack`, `check_layout` | The drawing that shows where each piece goes on the sheet. The page makes it and the workshop approves it. The contract does not store it, but can check it. | `SeatPlan`, which only holds the numbers of a spot |
| **Rotation** | Giro | `rotated` | Turning a piece 90 degrees so that it fits. | Turning wood on a lathe |
| **Gap and margin** | Separación y margen | `GAP`, `Error::Overlap`, `Error::OutOfSheet` | The 10 mm left between pieces and at the edges, for the cut. | Waste that could be used |
| **MDF** | MDF | `mdf` | Medium-density fiberboard: a smooth board of pressed wood fiber. | Solid wood |
| **Melamine board** | Melamina | `melamine` | Wood board with a hard decorative surface, used for furniture. | Plastic plates |
| **Plywood** | Fenólico | `plywood` | Thin layers of wood glued together into a board. | MDF, which is pressed fiber |
| **OSB** | OSB | `osb` | A board of large wood strands pressed with glue, used in building. | Plywood, which is made of whole layers |
| **Fiber cement board** | Placa de cemento | `fibercement` | A flat board of cement and fibers, used on walls and ceilings. | A concrete slab |
| **Granite** | Granito | `granite` | A very hard speckled stone, sold as a slab. | Marble |
| **Acrylic** | Acrílico | `acrylic` | A hard, clear plastic sheet, also known as plexiglass. | Acrylic paint |
| **Float glass** | Vidrio float | `glass` | Common flat clear glass. The glass shop cuts it and polishes its edges. | Acrylic, which is plastic |
| **Aluminium sheet** | Chapa de aluminio | `aluminium` | A thin, light metal sheet, 1 mm thick. The workshop cuts it with a guillotine. Fresh edges are sharp, so they are filed with gloves on. | Aluminium foil |
| **Foamed PVC board** | PVC espumado | `pvc` | A light, white plastic board, also sold as foamex or Sintra. It is cut with a craft knife and a metal ruler. It is never cut with a laser because it gives off toxic gases. | Acrylic, or foam board with paper faces |
| **Gray cardboard** | Cartón gris | `greyboard` | Thick, stiff cardboard for scale models and boxes. | Chipboard, which in many countries is a wood board |
| **Denim** | Denim | `denim` | Strong cotton fabric with fine diagonal lines and a lighter back, 1 mm thick. It comes on a roll. We recommend cutting it with scissors. It frays, shrinks and loses color in the first wash. | Cotton canvas, which has no diagonal lines |
| **Faux leather** | Cuerina | `fauxleather` | Fabric covered with plastic, 1 mm thick. It comes on a roll. It is never cut with a laser or heated because it can give off toxic gases. | Leather, which shows fibers at the edge |
| **Vinyl tarpaulin** | Lona vinílica | `tarp` | A mesh of threads between two layers of plastic, 1 mm thick. It comes on a roll. It is never cut with a laser or heated because it gives off toxic gases. | Cotton canvas, which is a cloth and lets air through |
| **Cow leather** | Cuero vacuno | `leather` | Tanned cow skin, 2 mm thick. It is cut with a craft knife and a metal ruler in several light passes. It is never cut with a laser because most leather is tanned with chromium. | Faux leather, whose pattern repeats |

## The people

| Term | In Spanish | In the code | Who it is | Who it is not |
|---|---|---|---|---|
| **Buyer** | Quien compra | `buyer` | Whoever joins a group order. Each buyer's money moves separately. | |
| **Shop** | Comercio | `supplier`, and `shop` in the permit | The business that sells the material. It opens the group order, chooses the workshop and says when the goods are ready. | The workshop. In the United States "shop" can also be a place where wood is cut: here it never is |
| **Workshop** | Taller | `workshop` | The business that cuts the shared sheet. It sets the price of its work when it opens the sheet. | The shop |
| **Arbiter** | Árbitro | `arbiter`, `resolve` | Who decides a reported problem, with two options only: pay the shop and the workshop, or refund the buyer. In this prototype it is the NESTRA team. | An administrator. An arbiter cannot take the money or change the rules |
| **Emily, Sarah and Mike** | Los mismos nombres | `cast`, `person` | Made-up buyers. The visitor plays Emily, and small contracts play the others. | Real users |

## The money

| Term | In Spanish | In the code | What it is | What it is not |
|---|---|---|---|---|
| **Deposit** | Depósito, depositar | `take`, `join` | The money you put in when you join. It is the most you can pay. | The final price, or a payment to the shop |
| **Limit** | Tope | `Seat.limit`, or `max_price` × `qty` for whole sheets | The most a buyer accepts to pay in total, service fee included. | What they end up paying, which is often less |
| **Hold** | Apartar | `OrderState::Held` | The contract holds the money. It can only go to the shop, the workshop and the service fee, or back to the buyer. | `held` in the page's code, a simulated reservation |
| **Final price** | Precio final | `Deal.cost` | What the buyer pays in total, with the service fee and, on a shared sheet, the cutting. It is fixed when the group order closes. | The deposit |
| **Share** | Parte del costo | `weight`, `seat_part` | How much of the price of the sheet each spot pays, such as 16%. The workshop's work is added separately. | The piece |
| **Cutting price** | Precio del corte | `work` | What the workshop charges for a spot. It cannot change after the shared sheet is opened. | Part of the price of the sheet |
| **Service fee** | Servicio | `buyer_fee_bps`, `seller_fee_bps` | NESTRA earns 4% added to what the buyer pays and 4% taken from what the shop and the workshop receive. It earns this only when an order is paid. | The network fee |
| **Refund** | Devolución, recuperar | `claim` | Money that returns to the buyer: what was not spent, or the whole deposit. Anyone can request it, but it only goes to the buyer. | Returning a product |
| **Contribution** | Aporte | `HAND_OVER` | The fixed 2.00 USDC paid by whoever picks up a leftover piece that someone passes on. All of it is for NESTRA, for connecting the two people and arranging the handover. A simulation today. | A donation, or a price chosen by the seller |

## Stellar and accounts

The page avoids technical words, so three things have a plain name there and a technical one in these documents.

| Term | In Spanish | In the code | What it is | What it is not |
|---|---|---|---|---|
| **Contract**. On the page, *program on Stellar* | Programa de Stellar | `contracts/nestra` | The code that holds the money and follows fixed rules. NESTRA cannot take the money out or change the rules. | A paper that people sign |
| **Testnet**. On the page, *Stellar test network* | Red de prueba de Stellar | `testnet` | The public copy of Stellar for trying things without real money. | The simulation, which uses no network |
| **Smart account**. On the page, *Stellar account* | Cuenta de Stellar | `createAccount`, `findAccount` | The account you open with a fingerprint or face, with no password. It is a contract that a passkey opens. | The temporary account of **Try it without an account** |
| **Passkey** | Huella o cara | `web/src/stellar/account.ts` | The key your device keeps and uses only after your fingerprint, face or screen lock. | The fingerprint itself, which never leaves the device |
| **USDC**, test USDC | USDC de prueba | `Config.token` | A digital dollar issued by Circle. The demo uses its test version, which has no value. | A coin made by NESTRA |
| **XLM** | XLM | `networkCost` | Stellar's own currency, used here only for the network fee. | What buyers pay with |
| **Network fee** | Lo que cobra la red | `chargedFor` | The very small amount Stellar charges for each transaction. | The service fee |
| **Transaction** | Operación | `send` | One step recorded on Stellar, with a public link. | The whole order, which has several |
| **Simulation** | Simulación | `simulated` | Something that happens only in your browser. It uses no Stellar and no money. | The test network, where the steps are real and the money is not |

## AI agents

They are an extra. [How they work](agents.md).

| Term | In Spanish | In the code | What it is | What it is not |
|---|---|---|---|---|
| **AI agent** | Agente de IA | `Permit.agent`, or whoever pays with x402 | A program that a person already uses and that can take a spot for them. NESTRA has none of its own. | A person who works for NESTRA |
| **Practice agent** | Agente de práctica | `practiceBuy` | An agent that our page runs, with its own key, to show how a permission works. | An AI |
| **Permission** | Permiso | `Permit`, `allow`, `stop` | What a person signs once so that one agent can buy from one shop, up to a limit and until a date. | The orders already made, which stay valid when it is removed |
| **Spending limit** | Tope del agente | `Permit.limit`. What remains is `left` | The most the agent can spend in total. The whole deposit of each order counts. The USDC token's allowance enforces it. | The limit of one order |
| **Allowance** | Autorización de USDC | `approve`, `allowance` | What the USDC contract lets another contract spend for a person. The person gives it to the permit contract. | Something the agent receives |
| **x402** | x402 | `web/server/agent-facilitator.ts` | An open standard to pay inside a web request. An agent with its own USDC uses it. | A currency |
| **Owner** | Persona dueña del pedido | `owner` | The person named to pick up an agent's order. Only they can confirm or report a problem. If nobody is named, it is the refund address. | The person who offers a leftover piece |
| **Refund address** | Dirección de devolución | `refund` | The account that receives what an agent's order did not spend. | The owner, though it can be the same account |
| **Mailbox** | Buzón del pedido | `contracts/mailbox` | A small contract made for one agent's order. It receives the money, takes the spot and returns what is not spent. | Email, or a wallet that someone controls |
| **Gate** | Contrato de entrada | `contracts/gate` | The contract that tells the address of an order's mailbox and creates it. It never holds money. | The agent API, which is a web address |

## Words that look alike

| Do not mix up | Because |
|---|---|
| **Group order** and **order** | Everyone's, and yours |
| **Shop** and **workshop** | One sells the sheet, the other cuts it |
| **Full sheet** and **whole sheet** | Shared by several people with every spot taken, and bought by one person |
| **Piece** and **spot** | The material, and its place on the sheet |
| **Service fee** and **network fee** | NESTRA charges the first, Stellar the second |
| **Test network** and **simulation** | In the first the steps are real. In the second nothing leaves your browser |
| **Closed** and **canceled** | The price is fixed and the order goes on, or it ended and each buyer can take the money back |

These documents also say *purchase* for a whole purchase from start to end, and *complaint* for a reported problem.
