# PlotPass scoring circuit

Formula: `score = 2×slope + rain + soil + water + 2×disturbed`.

- Score is 0–17 (5 bits).
- Class: Low 0–4, Moderate 5–8, High 9–12, Severe 13–17 (2 bits).
- 209 NAND gates, 9 inputs, 7 outputs. Combinational (no LATCH). That is 195 scoring gates plus 14 identity NANDs so TapeOut `eval()` — which reads the last `nOut` element signals — returns the architectural outputs.
- All 512 input combinations match the JavaScript reference model.
- Netlist encoding: each NAND is `0x00` + `a:u24be` + `b:u24be`. Signals 0 and 1 are constants; inputs start at 2.

## Tape-out (Matt does the wallet step)

Prefer the signing page, especially in the OKX mobile dapp browser, where tapeout.net has no obvious BLIF import:

**[deploy.html](https://0andadream.github.io/plotpass/deploy.html)**

That page calls `tapeout(bytes, 9, 7)` with the compiled netlist, reads `TAPEOUT_FEE()` live (0.0013 OKB exactly on 2 December 2026), and verifies:

- Palisades packed input `0x9201` → `0x49` (score 9, class High). Slope bin 2, rain 0, soil 1, water 2, disturbed 1.
- Awka western ridge `0x2f00` → `0x4b` (score 11, class High). Not `0x6b`.

You do not need to own a processor. Mint 209 NAND on a public CPU with a zero mint price (0.00066 OKB protocol fee on the listed older processors), or paste a CPU you control. Creating a new CPU currently costs 0.1 BEM. See `DEPLOY.md`.

## X Layer call (read-only)

- Chain ID 196. Factory: `0x1f09DAeFA827f02CBb40967cc91b259763760761`.
- On the processor's *circuits* contract: `eval(uint256 circuitId, bytes inputs) returns (bytes)`, selector `0x934d06ea`.
- Bits packed LSB-first per byte (TapeOut verified).
- `eval` is a free view call: no wallet, no gas.

The netlist bytes are in `plotpass-score.netlist.json`.
