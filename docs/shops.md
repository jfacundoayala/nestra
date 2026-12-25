# Shops with open sheets

[Explore](https://nestramarket.vercel.app/#/explore) shows how a neighborhood of shops could look. Each one has a sheet, a slab or a box that 2, 3 or 4 people are filling. You see who is waiting, how many people are missing and what you would pay for your part. Take a spot and watch it fill up.

- **Wood and boards.** MDF, plywood, white melamine board, eucalyptus and OSB.
- **Stone, ceramic and cement.** Marble, granite, ceramic tile and fiber cement board.
- **Plastics, glass, metal and cardboard.** Acrylic, foamed PVC board, float glass, aluminium sheet and gray cardboard.

Above the shops Explore counts what is open of each material, with how many orders there are and how many of their spots are taken. Tap a material to see only its orders.

The shops, the people and the prices are made up and nothing is sent to Stellar. The sums are the same ones the contract does. Only the last spot at Taller Norte uses the real contract.

Glass and marble shops also cut to measure, and some sell their leftover pieces. Sharing there is for whoever wants the rate of a whole sheet or slab and less left over. Nobody is made to buy it whole.

Obra Seca also sells aluminium sheet of 1 mm, in sheets of 1000 × 2000 mm. The workshop cuts it with a guillotine. Papel y Punto also sells foamed PVC board of 3 mm, in sheets of 1220 × 2440 mm. PVC must never be cut with a laser because it gives off toxic gases such as [chlorine](https://www.drs.illinois.edu/Page/SafetyLibrary/LaserCutters) and [hydrogen chloride](https://ehs.mit.edu/workplace-safety-program/laser-cutter-safety/). The site says so on each order and leftover piece of PVC, in Cut, in the price comparison and in Inspire.

![Three made-up shops with open sheets. Each one shows who is waiting, how many people are missing and which spot is open](images/shops.webp)

The seven made-up shops on the published site are Taller Norte, Dos Tablas, Cuatro Esquinas, La Veta, Luz Clara, Papel y Punto and Obra Seca. Tests that the plans fit, that the parts add up to the price, and that a shared part costs less than the whole sheet are in [`web/src/data/shops.test.ts`](https://github.com/jfacundoayala/nestra/blob/f753403354ea4d4ff278f12bba402d2c6dc030ae/web/src/data/shops.test.ts) and test `A22` in [`web/e2e/emily.spec.ts`](https://github.com/jfacundoayala/nestra/blob/f753403354ea4d4ff278f12bba402d2c6dc030ae/web/e2e/emily.spec.ts#L198).

See also [the project](project.md#6-the-parts-of-the-site), [Inspire](inspire.md) and the [judge's guide](test-guide.md).
