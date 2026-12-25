#!/bin/sh
# Publishes everything the demo needs, with one command:
#   scripts/deploy.sh local|testnet
# Addresses are saved in deployments/<network>.json, where the web reads them.
# The keys stay in the Stellar CLI's own folder, never in this repository.
set -e
cd "$(dirname "$0")/.."
NET="$1"
case "$NET" in
  # The local network calls itself testnet, so x402 works there untouched.
  local) RPC=http://localhost:8000/rpc; FRIENDBOT=http://localhost:8000/friendbot; EXPLORER=; HISTORY=http://localhost:8000 ;;
  testnet) RPC=https://soroban-testnet.stellar.org; FRIENDBOT=https://friendbot.stellar.org; EXPLORER=https://stellar.expert/explorer/testnet; HISTORY=https://horizon-testnet.stellar.org ;;
  *) echo "use: scripts/deploy.sh local|testnet"; exit 1 ;;
esac
PASS='Test SDF Network ; September 2015'
export STELLAR_RPC_URL="$RPC" STELLAR_NETWORK_PASSPHRASE="$PASS"
# The account people make with their fingerprint: OpenZeppelin's code,
# as published on testnet. We use it untouched. The local network gets a copy, and
# its hash is checked before it is published there. On testnet, the Verify contracts
# workflow checks it.
ACCOUNT_WASM=c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1
VERIFIER_WASM=e63a030d0f1a1481e36059a4837c433083b33e704c1f9625b7314795b6d72b76
VERIFIER=CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F
REVIEW_SECS=300   # time to report a problem; the shortest the contract accepts
ARBITER_SECS=300
BUYERS="${BUYERS-1 2 3}"   # accounts that buy the demo's USDC; none leaves it to the web
ISSUER=GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5   # Circle's test USDC
FEE_BPS=400       # 4 % on each side

key() { # creates the account the first time and prints its address
  stellar keys address "nestra-$NET-$1" >/dev/null 2>&1 || stellar keys generate "nestra-$NET-$1" >&2
  # Fails if it has funds already, and that is fine. A restarted local network has none.
  curl -s -o /dev/null "$FRIENDBOT?addr=$(stellar keys address "nestra-$NET-$1")" || true
  stellar keys address "nestra-$NET-$1"
}

sh contracts/build.sh >&2
# The files about to be published, and not only their source, have to pass.
for name in demo gate permit; do (cd "contracts/$name" && cargo test --locked >&2); done
DEPLOYER=$(key deployer); TREASURY=$(key treasury); ARBITER=$(key arbiter)
export STELLAR_ACCOUNT="nestra-$NET-deployer"

# USDC. On testnet, the one Circle issues. A new local network has none, so an
# account of our own plays Circle there and sells it in the same kind of market.
[ "$NET" = local ] && ISSUER=$(key circle)
USDC="USDC:$ISSUER"
if [ "$NET" = local ]; then
  stellar contract asset deploy --asset "$USDC" >&2 || true   # it exists already
  stellar tx new manage-sell-offer --selling "$USDC" --buying native --amount 10000000000000 --price 1:2 --source-account nestra-local-circle >&2
fi
TOKEN=$(stellar contract id asset --asset "$USDC")
stellar tx new change-trust --line "$USDC" --source-account "nestra-$NET-treasury" >&2

NESTRA=$(stellar contract deploy --wasm contracts/wasm/nestra.wasm -- --config "{\"token\":\"$TOKEN\",\"treasury\":\"$TREASURY\",\"arbiter\":\"$ARBITER\",\"buyer_fee_bps\":$FEE_BPS,\"seller_fee_bps\":$FEE_BPS,\"review_secs\":$REVIEW_SECS,\"arbiter_secs\":$ARBITER_SECS}")
MAILBOX=$(stellar contract upload --wasm contracts/wasm/nestra_mailbox.wasm)
GATE=$(stellar contract deploy --wasm contracts/wasm/nestra_gate.wasm -- --nestra "$NESTRA" --token "$TOKEN" --mailbox "$MAILBOX")
PERMIT=$(stellar contract deploy --wasm contracts/wasm/nestra_permit.wasm -- --gate "$GATE")
PERSON=$(stellar contract upload --wasm contracts/wasm/nestra_person.wasm)
DEMO=$(stellar contract deploy --wasm contracts/wasm/nestra_demo.wasm -- --nestra "$NESTRA" --token "$TOKEN" --person "$PERSON")

# The money of the demo: test XLM is swapped for USDC, which goes to the demo
# contract. Each buyer adds enough for about 60 visits, and visits that finish
# return most of it. If it runs low, the web buys more in the same way.
WHEN=$(date +%d%H%M%S)
for n in $BUYERS; do
  BUYER=$(key "buyer$n-$WHEN"); FROM="nestra-$NET-buyer$n-$WHEN"
  stellar tx new change-trust --line "$USDC" --source-account "$FROM" >&2
  stellar tx new path-payment-strict-send --send-asset native --send-amount 90000000000 --destination "$BUYER" --dest-asset "$USDC" --dest-min 10000000000 --source-account "$FROM" >&2
  AMOUNT=$(stellar contract invoke --id "$TOKEN" --source-account "$FROM" -- balance --id "$BUYER" | tr -d '"')
  stellar contract invoke --id "$TOKEN" --source-account "$FROM" -- transfer --from "$BUYER" --to "$DEMO" --amount "$AMOUNT" >&2
done

if [ "$NET" = local ]; then # a new local network has neither of the two
  for hash in $ACCOUNT_WASM $VERIFIER_WASM; do
    [ -f "contracts/wasm/$hash.wasm" ] || stellar contract fetch --wasm-hash "$hash" --rpc-url https://soroban-testnet.stellar.org --network-passphrase 'Test SDF Network ; September 2015' --out-file "contracts/wasm/$hash.wasm" >&2
    echo "$hash *contracts/wasm/$hash.wasm" | sha256sum -c >&2
  done
  stellar contract upload --wasm "contracts/wasm/$ACCOUNT_WASM.wasm" >&2
  VERIFIER=$(stellar contract deploy --wasm "contracts/wasm/$VERIFIER_WASM.wasm")
fi

mkdir -p deployments
cat > "deployments/$NET.json" <<JSON
{
  "network": "$NET",
  "rpc": "$RPC",
  "passphrase": "$PASS",
  "friendbot": "$FRIENDBOT",
  "explorer": "$EXPLORER",
  "history": "$HISTORY",
  "nestra": "$NESTRA",
  "demo": "$DEMO",
  "gate": "$GATE",
  "permit": "$PERMIT",
  "usdc": "$TOKEN",
  "usdcIssuer": "$ISSUER",
  "treasury": "$TREASURY",
  "arbiter": "$ARBITER",
  "accountWasm": "$ACCOUNT_WASM",
  "fingerprintVerifier": "$VERIFIER",
  "wasm": {
    "nestra": "$(sha256sum contracts/wasm/nestra.wasm | cut -d' ' -f1)",
    "demo": "$(sha256sum contracts/wasm/nestra_demo.wasm | cut -d' ' -f1)",
    "person": "$PERSON",
    "gate": "$(sha256sum contracts/wasm/nestra_gate.wasm | cut -d' ' -f1)",
    "mailbox": "$MAILBOX",
    "permit": "$(sha256sum contracts/wasm/nestra_permit.wasm | cut -d' ' -f1)"
  },
  "date": "$(date -u +%Y-%m-%dT%H:%MZ)"
}
JSON
cat "deployments/$NET.json"
