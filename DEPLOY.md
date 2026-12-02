# Deploy PlotPass on X Layer

## Status — live (2 December 2026, Africa/Lagos)

Matt signed the four transactions from `0x3750E5aa1F9361234F01a97d0D3B23561191B3fD` on X Layer. Check is pointed at the live circuit and contracts. No further authorization transaction is required: `PlotPassCertificate.mint` / `mintTo` are not restricted to the owner, so the escrow can call `mintTo` and the Check panel can call `mint` directly.

| What | Address or transaction |
| --- | --- |
| Processor / circuits, circuitId 12 | [`0x39E44DbA62811E87fDe122CA4d6c082568a384D0`](https://www.oklink.com/xlayer/address/0x39E44DbA62811E87fDe122CA4d6c082568a384D0) |
| PlotPassCertificate | [`0x9a3B0C0d56E806a7E8422893b75E1c5b72f3a25E`](https://www.oklink.com/xlayer/address/0x9a3B0C0d56E806a7E8422893b75E1c5b72f3a25E) |
| PlotPassEscrow | [`0x84E24DefBa3aC927D9671488eaA39508953302EA`](https://www.oklink.com/xlayer/address/0x84E24DefBa3aC927D9671488eaA39508953302EA) |
| Mint 209 NAND (nonce 0, 08:22:01) | [`0x7c0ef648154f3088ab28a98f1bca6b2c91ba0a824fe88aee55dc1b49898f0496`](https://www.oklink.com/xlayer/tx/0x7c0ef648154f3088ab28a98f1bca6b2c91ba0a824fe88aee55dc1b49898f0496) |
| Tape-out (nonce 1, 08:22:53) | [`0x7fa297fa722c60de2baa16abbdc52e4fd64b0e55fa92332f7a836854e63b9399`](https://www.oklink.com/xlayer/tx/0x7fa297fa722c60de2baa16abbdc52e4fd64b0e55fa92332f7a836854e63b9399) |
| Certificate create (nonce 2, 08:23:10) | [`0x1bb2b3c485ea2d7f27d83e074e0a04076511b7a093fc8cfad18353e79d600c82`](https://www.oklink.com/xlayer/tx/0x1bb2b3c485ea2d7f27d83e074e0a04076511b7a093fc8cfad18353e79d600c82) |
| Escrow create (nonce 3, 08:29:28) | [`0x0ead8f1fafac0572dd1e34b8dcce1d3f90ac414b191af2555d6dba2b643b1d68`](https://www.oklink.com/xlayer/tx/0x0ead8f1fafac0572dd1e34b8dcce1d3f90ac414b191af2555d6dba2b643b1d68) |

Live `eval()`: Palisades `0x9201` → `0x49`. Awka `0x2f00` → `0x4b`. The rest of this file is the signing path that was used, kept for a redeploy.


This is for Matt to sign, from a wallet he controls. Nothing in this repository holds a private key. The agent does not tape out, deploy, or spend.

Open the signing page in the OKX wallet dapp browser (or any injected wallet) on X Layer (chain 196):

**[deploy.html](https://0andadream.github.io/plotpass/deploy.html)**

The page is not linked from the public nav. It uses `window.okxwallet` or `window.ethereum`, adds or switches to chain 196, reads fees live, and embeds the compiled netlist and the `forge --via-ir` bytecode. Confirm every fee in the wallet before you approve it.

## Why not tapeout.net on a phone

The OKX mobile dapp browser does not show an obvious BLIF import on [tapeout.net](https://www.tapeout.net/). This page skips the canvas and calls `tapeout(bytes nl, uint32 nIn, uint32 nOut)` (`0x7bd3ac1d`) with the 1,463-byte NAND netlist already compiled in `circuit/plotpass-score.netlist.json`. Encoding is `0x00` + big-endian u24 inputs per cell. Fourteen identity NANDs are appended so TapeOut `eval()` — which returns the last `nOut` element signals — exposes the seven architectural outputs.

## You do not need to own a processor

Anyone who holds that CPU’s NAND can mint and tape out. You only need to create your own CPU if you want to set the mint price and keep the supply. That path currently costs **0.1 BEM** (see below), which a wallet holding only OKB cannot pay.

`deploy.html` defaults to an existing public processor with mint price 0 and a native protocol fee of 0.00066 OKB (TapeFun, with others in the list). You can pick another, or paste the circuits / transistors addresses of a CPU you control. Newer processors that report a 1e6 protocol fee pull BEM via `ERC20InsufficientAllowance` and will fail without a BEM approval — they are not in the default list.

Standing preference: use a processor you control if you have one. A shared public CPU is the cheap path that fits a ~0.033 OKB wallet.

## Fees, verified 2 December 2026 (Africa/Lagos)

Live reads on X Layer, factory `0x1f09DAeFA827f02CBb40967cc91b259763760761`:

- `TAPEOUT_FEE()` on sampled circuits (including TapeFun, Tapee, Fizzl, PULSE, LoteGate) is **0.0013 OKB exactly**. Under or over reverts with `"tapeout fee"`.
- Mint on those older processors: `mint(0, 209)` payable, `msg.value` at least `amount * mintPrice + protocolFee`. With mint price 0 that is **0.00066 OKB**. Gas used on a mainnet fork: 83,599 (estimate 90,106).
- Tape-out on a fork after that mint: estimate 829,880 gas, used 810,602. Burns 209 NAND. Event `TapedOut(circuitId, author, gateCount=209, nState=0)`, topic0 `0xc11215e417669c143c8a07aeb778034c0a0a85ebdf305d64a629b19a7a9ce031`.
- `eval(uint256,bytes)` (`0x934d06ea`) is a free view, LSB-first packing. After the hooked 209-gate netlist was taped out on the fork:
  - Palisades `0x9201` → `0x49` (score 9, class 2 High)
  - Awka western ridge `0x2f00` → `0x4b` (score 11, class 2 High)
  - A previous note that Awka should return `0x6b` was a typo (`0x6b` would be class Severe). The page blocks deploy on a mismatch with `0x49` / `0x4b`.
- Contract creates, `eth_estimateGas` from the funded wallet on mainnet RPC at 0.02 gwei: PlotPassCertificate ~2,057,589 gas, PlotPassEscrow ~1,171,860 gas. Gas in OKB is tiny at this price.
- **Estimated total to tape out and deploy, plus a 0.005 OKB reserve for a later demo lock: about 0.007 OKB.** Protocol fees are 0.00196 OKB; gas is on the order of 0.00008 OKB. That leaves room in a 0.0336 OKB wallet. Re-read the live table on the page before you sign — gas price and remaining NAND can move.

## Steps on the page

1. Connect the wallet. Confirm X Layer (196) is added or switched.
2. Pick a processor (or paste your own). The page reads `TAPEOUT_FEE()`, mint price, protocol fee, remaining supply, and balances live.
3. Check the budget against the 0.005 OKB reserve.
4. Mint 209 NAND if you do not already hold them.
5. Tape out. The page parses `circuitId` from the `TapedOut` event (fallback: `nextId()` after the tx).
6. Verify Palisades and Awka with read-only `eval()`. Deploy stays disabled on a mismatch.
7. Deploy `PlotPassCertificate(evalTarget, circuitId, "plotpass-score.v1")`, then `PlotPassEscrow(evalTarget, circuitId, certificate)`.
8. Copy the addresses and transaction hashes (OKLink links are next to each one). Then set:
   - `XLAYER.processor`, `XLAYER.circuits`, `XLAYER.circuitId` in `js/chain.js`
   - `CFG.escrow` and `CFG.certificate` in `js/escrow.js`

Those fields are now set in `js/chain.js` and `js/escrow.js`. Check scores with the live circuit. The lock panel sends a real transaction.

## Creating your own CPU (optional, needs BEM)

The factory was upgraded. `createCPU(string name, string symbol, string story, uint256 transistorSupply, uint256 mintPrice)` (`0x47f9b5fd`) is no longer paid in native OKB. Sending value reverts. A zero-value call reverts `ERC20InsufficientAllowance` until you approve the factory to spend **0.1 BEM** (`deployFee() = 10000000` of an 8-decimal token). The official X Layer BEM is `0x60e62Efa9405d6873C5deaBD4E6CC91c25363952`. `protocolFee()` on the factory is 0.01 BEM. The page does not buy BEM or submit `createCPU`.

Whether a *new* CPU’s `mint()` still takes native OKB or also pulls BEM was not fully verified (the transistor beacon implementation has not changed, but new CPUs already in the wild with a 1e6 protocol fee revert mint with a BEM-style allowance error). If you go this way, confirm the mint payment token after `createCPU` and before you rely on a 0.00066 OKB figure.

## Foundry, if you prefer a key on your own machine

The key stays in your shell. Do not commit it. Do not type it into chat.

```bash
export PATH="$HOME/.foundry/bin:$PATH"
cd contracts

export PLOT_PASS_EVAL_TARGET=$CIRCUITS
export PLOT_PASS_CIRCUIT_ID=$CIRCUIT_ID
# Optional. Default is plotpass-score.v1.
# export PLOT_PASS_CIRCUIT_VERSION=plotpass-score.v1

forge script script/Deploy.s.sol:DeployScript \
  --rpc-url https://rpc.xlayer.tech \
  --broadcast \
  --private-key $PLOT_PASS_KEY
```

You can also verify the 24 local tests first, with no network and no key:

```bash
cd contracts && forge test
```

## After deploy: the live demo

1. Point Check at the live addresses as above and commit that config from your machine.
2. Open Check, leave the Palisades preset selected, score it (9, High).
3. Connect the same wallet, confirm X Layer (196).
4. **Lock with High cap (class ≤ 2)** for a small amount (0.002 OKB is enough). Claim it. The beneficiary should receive the funds. Leave Beneficiary blank to use your own wallet, so the release comes back to you.
5. Lock again with **Moderate cap (class ≤ 1)**. Claim it. The depositor should be refunded.
6. Optional: mint a certificate NFT from the same panel, or from the certificate page.
7. Save the transaction hashes and a short screen recording. Judges need contract addresses and a demo of at most three minutes.

## Optional: host on DeWEB

The tree is already static, with relative paths. Opening a DeWEB container is a paid wallet step. Confirm the opener fee (`0x536adD8F30f03b69f6fbF29d425A816A0dC50106` is the address in our client) in the wallet before you approve. GitHub Pages is already used for `deploy.html` and costs nothing.

## Submit

Event page: https://web3.okx.com/xlayer/build-x-series  
Form: https://forms.gle/EoDNbxQ65dev1wFd9  
Deadline: 7 December 2026, 23:59 UTC (8 December 2026, 12:59 AM Africa/Lagos). The event page still called that deadline provisional when this was written.

The form will ask for X Layer addresses. Use the circuits / circuit ID, the escrow, and the certificate. Include the demo video.

## If something reverts

- `"tapeout fee"` — `msg.value` was not exactly `TAPEOUT_FEE()`.
- `"insufficient"` on mint — not enough native OKB for `amount * mintPrice + protocolFee`.
- `ERC20InsufficientAllowance` — that processor or `createCPU` wants BEM, not OKB.
- `NotConfigured` — eval target was address zero.
- `BadArgs` on `lock` — empty bins, zero plotId or sourcesHash, max class above 3, deadline not in the future, zero amount, or `msg.value` mixed with an ERC-20.
- `AlreadySettled` — `claim` already ran for that id.
- A score that disagrees with the JavaScript reference — do not keep locking against that circuit; the tests in `contracts/test` are the expected behaviour.
