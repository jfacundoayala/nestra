# Shops with open sheets

[Explore](https://nestramarket.vercel.app/#/explore) shows how a neighborhood of shops could look. Each one has a sheet, a slab, a length of fabric or a box that 2, 3 or 4 people are filling. You see who is waiting, how many people are missing and what you would pay for your part. Take a spot and watch it fill up.

- **Wood and boards.** MDF, plywood, white melamine board, eucalyptus and OSB.
- **Stone, ceramic and cement.** Marble, granite, ceramic tile and fiber cement board.
- **Plastics, glass, metal and cardboard.** Acrylic, foamed PVC board, float glass, aluminium sheet and gray cardboard.
- **Fabric and leather.** Denim, faux leather, vinyl tarpaulin and cow leather.

Above the shops Explore counts what is open of each material, with how many orders there are and how many of their spots are taken. Tap a material to see only its orders.

The shops, the people and the prices are made up and nothing is sent to Stellar. The sums are the same ones the contract does. Only the last spot at Taller Norte uses the real contract.

Glass and marble shops also cut to measure, and some sell their leftover pieces. Sharing there is for whoever wants the rate of a whole sheet or slab and less left over. Nobody is made to buy it whole.

Obra Seca also sells aluminium sheet of 1 mm, in sheets of 1000 × 2000 mm. The workshop cuts it with a guillotine. Papel y Punto also sells foamed PVC board of 3 mm, in sheets of 1220 × 2440 mm.

## Fabric and leather

Corte y Pliegue sells denim, faux leather, vinyl tarpaulin and leather. These are sewn and not sawn, so people share something else.

- **Denim, faux leather and tarpaulin come on a roll.** What people share is a *length* cut from it. In these examples it is 3000 mm long and as wide as the roll, 1500 mm for denim and tarpaulin and 1400 mm for faux leather. A group order in Bulk is several lengths.
- **A hide has an irregular outline and is not even all over.** What people share is only the straight useful rectangle marked inside half a hide, here of 1500 × 800 mm. The rest of the hide is not shared.

What real shops publish about these materials is in the [business model](business-model.md#fabric-faux-leather-tarpaulin-and-leather).

## Never with a laser

PVC must never be cut with a laser because it gives off toxic gases such as [chlorine](https://www.drs.illinois.edu/Page/SafetyLibrary/LaserCutters) and [hydrogen chloride](https://ehs.mit.edu/workplace-safety-program/laser-cutter-safety/). Vinyl tarpaulin is coated with PVC and faux leather [often has it too](https://wiki.happylab.at/w/Nicht_geeignete_Materialien/en). Most leather is tanned with chromium, which a laser can turn into a toxic form, and nobody can tell by looking. The University of Colorado [puts vinyl, artificial leather and chromium-tanned leather](https://www.colorado.edu/ehs/laboratory-research-safety/laser-safety/laser-cutters) among the materials that must not go in a laser cutter unless its maker approves them.

The site says so on each order and leftover piece of these four materials, in Cut, in the price comparison and in Inspire. Denim can be cut with a laser if the extractor is on, but we recommend scissors.

![Three made-up shops with open sheets. Each one shows who is waiting, how many people are missing and which spot is open](images/shops.webp)

The eight made-up shops are Taller Norte, Dos Tablas, Cuatro Esquinas, La Veta, Luz Clara, Papel y Punto, Obra Seca and Corte y Pliegue. Tests that the plans fit, that the parts add up to the price, and that a shared part costs less than the whole sheet are in [`web/src/data/shops.test.ts`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/src/data/shops.test.ts) and test `A22` in [`web/e2e/emily.spec.ts`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/e2e/emily.spec.ts#L249).

See also [the project](project.md#6-the-parts-of-the-site), [Inspire](inspire.md) and the [judge's guide](test-guide.md).
