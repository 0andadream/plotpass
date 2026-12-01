# Deploy PlotPass on X Layer

This is for Matt to sign, from a fresh wallet he controls. Nothing in this repository holds a private key. The agent does not tape out, deploy, or spend.

Do not use a shared processor unless you decide to. An existing processor that you own is enough. Confirm every fee in your wallet before you approve it. Figures below are from public docs as of 1 December 2026 and can move.

## What you will need

- A fresh X Layer (chain 196) wallet, with enough OKB for:
  - Tape-out fee, documented as `TAPEOUT_FEE()` ≈ 0.0013 OKB plus gas
  - Two contract creates (escrow and the certificate NFT)
  - A small demo lock (the UI default is 0.01 OKB) and the claim
  - Optional DeWEB container open, often quoted around 0.08 OKB — confirm at the opener, not from this file
- Foundry (`forge`, `cast`). On this box it lives at `~/.foundry/bin`.
- The netlist already in the repo: `circuit/plotpass-score.blif` (9 inputs, 7 outputs, 195 NAND after constant-folding).

Budget ballpark if those published fees still hold: about $15–22 in OKB is enough for tape-out, the two deploys, a couple of demo locks, and probably DeWEB. Check the live OKB price and the wallet quote, not this paragraph, before you send.

## 1. Tape out the scoring circuit

1. Open [tapeout.net](https://www.tapeout.net/) (or the TapeKit path you already use) while connected to X Layer.
2. Import `circuit/plotpass-score.blif`. Set **9 inputs** and **7 outputs**. Bits are packed LSB-first, the same way `js/circuit.js` packs them.
3. Call `tapeout(bytes, uint32 nIn, uint32 nOut)` on a processor you control. Documented selector: `0x7bd3ac1d`. The factory in our client is `0x1f09DAeFA827f02CBb40967cc91b259763760761`. `eval()` is typically on the circuits contract, selector `0x934d06ea`, ABI `eval(uint256 circuitId, bytes input) returns (bytes)`.
4. Write down:
   - the **processor** address
   - the **circuits** address that exposes `eval`
   - the **circuit ID** of `plotpass-score`

## 2. Confirm `eval()` before you deploy anything else

From a read-only `cast` call (no spend):

```bash
# Palisades packed input 0x9201 should return score 9, class 2 (High).
# Output byte 0x49 = score in bits 0–4, class in bits 5–6.
cast call $CIRCUITS "eval(uint256,bytes)(bytes)" $CIRCUIT_ID 0x9201 --rpc-url https://rpc.xlayer.tech
```

You want a 1-byte (or left-padded) result whose low 7 bits are `0x49`. The Awka western-ridge input `0x2f00` should come back as score 11, class 2 (`0x6b`).

If this does not match `js/circuit.js`, stop and do not deploy the escrow against that circuit ID.

## 3. Deploy the escrow and the certificate NFT

From the repo, using a key that never enters git, never goes into a ticket, and never gets pasted back to an agent:

```bash
export PATH="$HOME/.foundry/bin:$PATH"
cd contracts

export PLOT_PASS_EVAL_TARGET=$CIRCUITS   # the contract that exposes eval()
export PLOT_PASS_CIRCUIT_ID=$CIRCUIT_ID
# Optional. Default is plotpass-score.v1. Passed as the third constructor argument to PlotPassCertificate.
# export PLOT_PASS_CIRCUIT_VERSION=plotpass-score.v1

# The key stays in your shell. Do not commit it. Do not type it into chat.
forge script script/Deploy.s.sol:DeployScript \
  --rpc-url https://rpc.xlayer.tech \
  --broadcast \
  --private-key $PLOT_PASS_KEY
```

The script deploys `PlotPassCertificate` first (`evalTarget`, `circuitId`, `circuitVersion`), then `PlotPassEscrow` (`evalTarget`, `circuitId`, certificate address). The two required env vars are unchanged; `PLOT_PASS_CIRCUIT_VERSION` is optional and defaults to `plotpass-score.v1`. The script prints both addresses. Keep them, and the transaction hashes, for the submission form.

`PlotPassCertificate` now stores plotId, lat/lng E6, sourcesHash, assessedAt, circuit version, and revoked / supersededBy. `PlotPassEscrow.lock` takes those plotId and sourcesHash values as extra arguments so they are bound at deposit. `mintCertificate` on escrow passes the bound ids into the NFT.

You can also verify the 24 local tests first, with no network and no key:

```bash
cd contracts && forge test
```

They use a `MockProcessor` that mirrors `js/circuit.js`, including all 512 input combinations, a Palisades High-cap release, a Moderate-cap refund, a deadline refund, ERC-20, a reentrancy attempt on `claim`, revoke, supersede, escrow binding, and immutability.

## 4. Point the site at the live addresses

In `js/chain.js` set:

- `XLAYER.processor`
- `XLAYER.circuits`
- `XLAYER.circuitId`

In `js/escrow.js`, in `CFG`, set:

- `escrow` to the PlotPassEscrow address
- `certificate` to the PlotPassCertificate address

Until those four fields are set, Check scores with the JavaScript reference, and the “Lock a demo deposit” panel stays in **mock mode** and will not send a transaction.

Commit that config change from your machine after you have the addresses. Anyone opening Check with a wallet on X Layer can then lock and claim for real.

## 5. Run the live demo once

1. Open Check, leave the Palisades preset selected, score it (9, High).
2. Connect the same wallet, confirm X Layer (196) is added or switched.
3. **Lock with High cap (class ≤ 2)** for a small amount (0.01 OKB is the default). Claim it. The beneficiary should receive the funds.
4. Lock again with **Moderate cap (class ≤ 1)**. Claim it. The depositor should be refunded.
5. Optional: mint a certificate NFT from the same panel, or from the certificate page.
6. Save the transaction hashes and a short screen recording. Judges need contract addresses and a demo of at most three minutes.

## 6. Optional: host on DeWEB

The tree is already static, with relative paths. Opening a DeWEB container is a paid wallet step. Confirm the opener fee (`0x536adD8F30f03b69f6fbF29d425A816A0dC50106` is the address in our client) in the wallet before you approve. GitHub Pages also works and costs nothing.

## 7. Submit

Event page: https://web3.okx.com/xlayer/build-x-series  
Form: https://forms.gle/EoDNbxQ65dev1wFd9  
Deadline: 7 December 2026, 23:59 UTC (8 December 2026, 12:59 AM Africa/Lagos). The event page still called that deadline provisional when this was written.

The form will ask for X Layer addresses. Use the circuits / circuit ID, the escrow, and the certificate. Include the demo video.

## If something reverts

- `NotConfigured` — eval target was address zero. Pass the circuits contract into the constructor or call `setConfig` as the deployer.
- `BadArgs` on `lock` — empty bins, zero plotId or sourcesHash, max class above 3, deadline not in the future, zero amount, or `msg.value` mixed with an ERC-20.
- `AlreadySettled` — `claim` already ran for that id.
- A score that disagrees with the JavaScript reference — do not keep locking against that circuit; the tests in `contracts/test` are the expected behaviour.
