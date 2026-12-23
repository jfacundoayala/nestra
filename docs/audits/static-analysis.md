# Static analysis

Two programs that read the source looking for common mistakes. They do not know what the contract is for, so each alert needs a person to look at it. This page has every one of them.

## Clippy

The official Rust checker, version 0.1.99, on the five contracts with every warning treated as an error. It runs [on each change](../../.github/workflows/ci.yml).

**Result: 0 alerts.** The first time there were 9: 6 in `nestra`, 2 in `demo` and 1 in `gate`. We corrected the source without changing the compiled file, so the contracts on Stellar are still the same. Three rules are switched off, and this is why:

| Contract | Rule | Why |
|---|---|---|
| `nestra` | `needless_borrows_for_generic_args` | Following it changes the compiled file, and it is only about style |
| `demo` | `mistyped_literal_suffixes`, `inconsistent_digit_grouping` | `42_00` is 42.00 written in cents, on purpose |

## Scout

CoinFabrik's checker for Stellar contracts, version 0.3.19. It runs by hand in [Deep checks](https://github.com/jfacundoayala/nestra/actions/workflows/deep-checks.yml).

| Contract | Critical | Medium | Suggestions |
|---|---|---|---|
| `nestra` | 30 | 14 | 15 |
| `demo` | 2 | 2 | 0 |
| `gate` | 0 | 1 | 0 |
| `mailbox` | 0 | 3 | 1 |
| `person` | 0 | 2 | 0 |

**We read the 70 and changed none of the code.** "Critical" is how serious that kind of mistake is, not proof that it is there.

### Sums that could overflow: 32, critical

Scout marks each sum, subtraction or multiplication written with the ordinary sign. In these contracts a sum that overflows **stops the operation and undoes it**, because all five are compiled with `overflow-checks = true`. It never leaves a wrong amount.

The numbers cannot get that far either:

- A unit price has a ceiling, `MAX_UNIT_PRICE`. Multiplied by the fee and by the share of a sheet, it uses less than a billionth of what the number can hold.
- The one multiplication with an amount chosen by the buyer, the deposit in `join`, uses `checked_mul` and answers `BadOrder`.
- Units never add up to more than the stock, and dates have a maximum number of days.
- In the cutting plan, the sizes are 32-bit numbers added as 64-bit ones.

### Loops with no limit: 6, medium

The loops go over the orders and the shared sheets of a purchase, and both have a limit: 20 orders (`MAX_BUYERS`), 12 sheets (`MAX_SHARED`) of 6 places (`MAX_SEATS`), and 50 payments between them all (`MAX_PAYMENTS`).

This kind of alert deserves attention. Our own review found that a workshop could open and withdraw sheets without end, and that is why `MAX_SHARED` exists.

### `unwrap`: 9, medium

Seven read what the constructor always saves, so it cannot be missing. The other two, in `nestra`:

- `owner` reads who took a place, and is only called for an order that is being paid, which always has a buyer.
- `pay` reads the workshop, and only when there is something to pay it. A shared sheet cannot be opened without a workshop.

### Lists received without checking: 5, medium

- `create`, `open_shared` and `check_layout` receive lists of a fixed type and check each element before using it.
- `act`, in `person`, passes the list on without looking. Only the demo contract that created that person can call it.

### Changes without a notice: 16, suggestions

The 15 of `nestra` do publish an event: `Created`, `Joined`, `Closed`, `Ready`, `Paid`, `Returned` and the rest. Scout does not see it. In the mailbox, the event is the transfer itself.

### List changed without permission: 2, medium

One is a list in memory that is not saved. The other is in the constructor of the demo, which runs only once.

## Repeat it

```sh
cd contracts/nestra
cargo clippy --all-targets --locked -- -D warnings
docker run --rm -e INPUT_TARGET=/scoutme -v "$PWD:/scoutme" coinfabrik/scout:0.3.19
```
