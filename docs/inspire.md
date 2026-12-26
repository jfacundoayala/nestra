# Inspire: what to make with it

Material is also wasted when nobody knows what to do with it. [Inspire](https://nestramarket.vercel.app/#/inspire) is a specialised assistant that only knows about materials. It starts with the one you have. You choose one of our 18 by its picture, grouped in seven families that go from wood and boards to fabric and leather.

For each one you see:

- What it is like and what it is good for.
- How to work with it safely. Who cuts it, the dust, the eyes, the gloves and what never goes under a laser.
- How not to waste it. How to plan the cuts, how to store it and what still comes out of a small leftover.
- What you can make with it.
- What to do with what is left. The button takes you to the **Material library** (*Materialoteca* in Spanish), where you post it and somebody else picks it up. That person contributes 2.00 USDC. All of it goes to NESTRA for connecting you two and arranging the handover. If you want to be paid you can sell the piece instead.

The ideas come in a chat. They fit a posted piece, a size you need or a leftover piece you have. Tap what it is for or ask in your own words. It shows the finished object, the parts it needs, its cutting plan and the steps. If you ask how to cut, glue or paint the material, it tells you the tools. It only suggests ideas whose parts really fit. If the material is not right for that, it says so and explains why.

**The tools and the steps change with the material.**

- The workshop cuts aluminium sheet with a guillotine, and you file the sharp edges with gloves on.
- Foamed PVC board is cut with a craft knife and a metal ruler.
- Acrylic is scored 10 to 15 times and snapped over the edge of a table. A workshop makes the small holes because it cracks near an edge.
- The glass shop cuts glass and polishes its edges.
- The workshop cuts stone, tile and fiber cement because their dust is harmful.
- Denim, faux leather and vinyl tarpaulin are cut with scissors, and leather with a craft knife and a metal ruler. Then they are sewn or joined with rivets, snaps or contact adhesive.

**Inspire says no when it is not safe.**

- It refuses to cut PVC, faux leather, vinyl tarpaulin or leather with a laser, because they can give off toxic gases. An idea of the AI that names a laser for one of them is left out.
- It refuses to heat PVC, faux leather or tarpaulin for the same reason.
- It refuses anything that touches food, is for a baby, goes next to a flame or has to hold weight, such as a chair or a shelf.
- For a hot mug on a glass coaster it warns that ordinary glass can crack.

The published site uses the 42 ideas we wrote and an AI. There are at least six for every material, and each piece in the market has a button that says how many fit in it. The AI adds its own ideas and the same code checks that they fit. Without an API key in the server only the written ideas appear.

![Inspire shows three things you could make with a piece of MDF, each one with a picture of the finished object and its cutting plan](images/inspire.webp)

Inspire needs no key for the written ideas. For ideas made by AI set `GEMINI_API_KEY` or `GROQ_API_KEY` in the environment or in `web/.env.local`, which git ignores. [Publishing](publishing.md) has the other settings. Each server asks the AI at most 40 new questions an hour. Past that, or if the provider has no room, the page shows the ideas we wrote.

The pictures of the finished objects are 3D examples we made, not photos. The tests of Inspire's AI use made-up answers. On 26 December 2026 we also asked the published site for a pencil box and a door sign in MDF and it answered with ideas of the AI. The written ideas match your question by keywords. If it has no idea to suggest, it says so.

The safety and storage tips come from safety agencies, makers and trade guides. Their links are next to each tip in [`web/src/data/care.ts`](../web/src/data/care.ts), and [`web/src/data/care.test.ts`](../web/src/data/care.test.ts) checks that no material is left without them.

Proof that every written idea fits its material: [`web/src/data/ideas.test.ts`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/src/data/ideas.test.ts) and [`web/server/inspire.test.ts`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/server/inspire.test.ts). Proof that Inspire says no when the material cannot do the job: [`web/src/data/wish.test.ts`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/src/data/wish.test.ts) and test `A20` in [`web/e2e/emily.spec.ts`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/e2e/emily.spec.ts#L216).

See also [the judge's guide](test-guide.md#5-get-ideas) and [the technical overview](technical-overview.md).
