# Contributing

NESTRA is a hackathon project by Lucía Paz and Juan Facundo Ayala. It runs only on Stellar testnet with test money and it has not been audited.

## You found a problem

[Open an issue](https://github.com/jfacundoayala/nestra/issues/new/choose). Tell us what you did, what you expected and what happened. If it is about a purchase, add the link to its transaction. No real money is at risk, so the report can be public. More in [SECURITY.md](SECURITY.md).

## You want to change something

Read [AGENTS.md](AGENTS.md) first. It is one page. It says how to run the project, how to test it, where things are and the rules we keep when we change it.

Use Node 24. The file `.nvmrc` says so.

## Run the tests

These three need no compiled contracts.

```sh
(cd contracts/nestra && cargo test --locked)   # the contract that holds the money, needs Rust 1.99.1
(cd web && npm ci && npm test)                 # the web page, needs Node 24
python scripts/prices.py                       # the savings we publish
```

The tests of the other contracts and the demo in a browser need more tools. The whole list is in [AGENTS.md](AGENTS.md#test-it). [CI](.github/workflows/ci.yml) runs all of it on every pull request.

## Open a pull request

- Keep it small. Say what changes for a person who uses the page.
- New code that holds money comes with a test of its way out.
- Every visible text exists in Spanish and English.
- No keys in the repository, not even test ones.

Juan Facundo reviews every change. Lucía decides how it looks and what it says.
