# Inspire: what to make with it

This page keeps the Inspire section that used to sit in the README, with the same links.

Material is also wasted when nobody knows what to do with it. [Inspire](https://nestramarket.vercel.app/#/inspire) starts from a posted material, a size you need or a leftover piece you have. It works like a chat. Tap what it is for or ask in your own words. It shows the finished object, its cutting plan and the steps. It only suggests ideas whose parts really fit. If the material is not right for that, it says so and explains why.

The published site uses the 25 ideas we wrote. If the server has an API key, an AI adds its own ideas and the same code checks that they fit.

![Inspire shows what you could make with a piece of MDF, with the finished object, the cutting plan and the steps](images/inspire.png)

Inspire needs no key for the 25 written ideas. For ideas made by AI set `GEMINI_API_KEY` in the environment or in `web/.env.local`, which git ignores. [Publishing](publishing.md) has the other settings.

The pictures of the finished objects are 3D examples we made, not photos. Inspire's AI has only been tested with made-up answers, not with a real one yet. The published site matches your question by keywords. If it has no idea to suggest, it says so.

Proof that every written idea fits its material: [`web/src/data/ideas.test.ts`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/src/data/ideas.test.ts) and [`web/server/inspire.test.ts`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/server/inspire.test.ts). Proof that Inspire says no when the material cannot do the job: [`web/src/data/wish.test.ts`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/src/data/wish.test.ts) and test `A20` in [`web/e2e/emily.spec.ts`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/emily.spec.ts#L119).

See also [the judge's guide](test-guide.md#4-get-ideas) and [the technical overview](technical-overview.md).
