# PlotPass scoring circuit

Formula: `score = 2×slope + rain + soil + water + 2×disturbed`.

- Score is 0–17 (5 bits).
- Class: Low 0–4, Moderate 5–8, High 9–12, Severe 13–17 (2 bits).
- 195 NAND gates, 9 inputs, 7 outputs. Combinational (no LATCH).
- All 512 input combinations match the JavaScript reference model.

## Import and tape-out (Matt does the wallet step)

1. Open the canvas at [tapeout.net](https://www.tapeout.net/).
2. Import `plotpass-score.blif`.
3. Simulate a few vectors (the Palisades example: slope=3, rain=0, soil=2, water=1, disturbed=1 → score 11, class High).
4. Tape out on an **existing X Layer processor** (do not create a new processor). Fee is read live; Cerebr documented `TAPEOUT_FEE() = 0.0013 OKB` exactly, plus transistors burned one-per-NAND and gas in OKB.
5. Send back the **processor (circuits) contract address** and the **circuit ID**.

## X Layer call (read-only)

- Chain ID 196. Factory: `0x1f09DAeFA827f02CBb40967cc91b259763760761`.
- On the processor's *circuits* contract: `eval(uint256 circuitId, bytes inputs) returns (bytes)`, selector `0x934d06ea`.
- Bits packed LSB-first per byte (TapeOut verified).
- `eval` is a free view call: no wallet, no gas.

The netlist bytes are in `plotpass-score.netlist.json`.
