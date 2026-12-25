# Security policy

NESTRA runs **only on Stellar testnet**, with test money, and has **not been audited**. Do not use it with real money.

**Did you find something?** [Open an issue](https://github.com/jfacundoayala/nestra/issues/new). As no real money is at risk, it can be public. Tell us what you did, what you expected and what happened. If it is about a purchase, add the link to its transaction.

The version we maintain is the one in `main`, which is also the one on [nestramarket.vercel.app](https://nestramarket.vercel.app).

## Known limits on testnet

- The demo contract gives test USDC to anyone who calls `prepare`. That is on purpose and only on testnet. The site tops it up when it runs low.
- One person with many accounts can take several spots with deposits they get back later. Nobody loses money, but the others wait. A version with real money needs a minimum deposit or a list of accounts.

## Where to read more

| To see | Read |
|---|---|
| Who can do what with the money, and what must never break | [Security](docs/security.md) |
| What we thought could go wrong | [Threat model](docs/audits/threat-model.md) |
| What we found and how we fixed it | [Reviews](docs/audits/README.md) |
