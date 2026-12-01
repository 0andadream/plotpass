# PlotPass

Static site for a TapeOut scoring circuit on X Layer. Relative paths, vendored Leaflet, fonts and JS, so it can be served from GitHub Pages or DeWEB.

Do not treat this as a survey, legal opinion, or insurance rating. See `disclaimer.html`.

## Run locally

```bash
cd /workspace/plotpass
python3 -m http.server 8766
```

Open `http://127.0.0.1:8766/`.

## Circuit

`circuit/plotpass-score.blif` is the import file for [tapeout.net](https://www.tapeout.net/).  
`circuit/build.mjs` builds the netlist, the reference model, and runs all 512 input combinations.

```
score = 2×slope + rain + soil + water + 2×disturbed   # 0–17, 5 bits
class: 0 Low 0–4, 1 Moderate 5–8, 2 High 9–12, 3 Severe 13–17
```

Slope bins (locked to the Awka South map): 0 = 0–5%, 1 = 5–10%, 2 = 10–15%, 3 = above 15%.

195 NAND gates after constant-folding. 9 inputs, 7 outputs, LSB-first packing.

`js/chain.js` knows the X Layer `eval(uint256,bytes)` ABI (selector `0x934d06ea`) and will issue a read-only `eth_call` once `XLAYER.circuits` and `XLAYER.circuitId` are set. Until then, Check uses the JS reference and labels the result as a mock.

No wallet, no spend, and no GitHub remote are included in this folder’s default flow.


## Cached preset values

Pacific Palisades and the Awka South western-ridge preset always have a complete score in the demo. Slope, rainfall, soil and distance to water were measured on 1 December 2026 from Open-Meteo, SoilGrids (ISRIC) and OpenStreetMap. Live fetches are tried first; the cache is used only when a live call fails, and is labelled “cached from &lt;source&gt;, &lt;date&gt;” on Check and on the certificate. No invented values.
