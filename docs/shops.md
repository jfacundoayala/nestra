# Shops with open sheets

This page keeps the shop demo that used to sit in the README, with the same links and the same honesty about what is simulated.

[Explore](https://nestramarket.vercel.app/#/explore) shows how a neighborhood of shops could look. Each one has a sheet, a box or a bucket that 2, 3 or 4 people are filling. There is wood, ceramic tile, marble, acrylic, cardboard and paint from a shared bucket. The sheets for 4 people come first. You see who is waiting, how many people are missing and what you would pay for your part. Take a spot and watch the sheet fill up.

The shops, the people and the prices are made up and nothing is sent to Stellar. The sums are the same ones the contract does. Only the last spot at Taller Norte uses the real contract.

![Three made-up shops with open sheets. Each one shows who is waiting, how many people are missing and what you can make with that material](images/shops.png)

The seven made-up shops on the published site are Taller Norte, Dos Tablas, Cuatro Esquinas, La Veta, Luz Clara, Papel y Punto and Medio Balde. Tests that the plans fit, that the parts add up to the price, and that a shared part costs less than the whole sheet are in [`web/src/data/shops.test.ts`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/src/data/shops.test.ts) and test `A22` in [`web/e2e/emily.spec.ts`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/emily.spec.ts#L151).

See also [the project](project.md#6-the-parts-of-the-site), [Inspire](inspire.md) and the [judge's guide](test-guide.md).
