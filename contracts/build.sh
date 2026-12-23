#!/bin/sh
# Builds the contracts into contracts/wasm/, ready to test and to publish.
set -e
cd "$(dirname "$0")"
for name in nestra person demo mailbox gate permit; do
  # Cargo trusts file dates. After breaking a contract on purpose and restoring
  # it, that left a broken file here once. Always build from what is written now.
  touch "$name/src/lib.rs"
  stellar contract build --locked --manifest-path "$name/Cargo.toml" --out-dir wasm
done
