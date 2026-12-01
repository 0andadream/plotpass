# PlotPass

**Public layers are read. A circuit scores them. Anyone can re-run the function.**

## Look

![PlotPass home: a Palisades point scores 9, class High, from public slope, soil, rain and water](docs/demo-thumb.png)

Click a place. Slope, soil, rainfall and distance to water are read from public sources, reduced to coarse bins, and scored by a TapeOut circuit on X Layer. Until a circuit ID is taped out, Check uses the published JavaScript reference model and labels the result a local mock. The default commands do not open a wallet and do not spend.

This is a static tree: relative paths, vendored Leaflet, fonts and JS. It can be served from GitHub Pages or from X Layer DeWEB.

Built during the [X Layer TapeOut Accelerate](https://web3.okx.com/xlayer/build-x-series) window (16 October 2026 through 7 December 2026, 23:59 UTC). The scoring function is the on-chain piece. Fetching and binning stay off-chain, and the certificate says so.

## Quickstart

Python 3 for the site. Node.js only if you want to rebuild and test the circuit.

```bash
python3 -m http.server 8766
```

Open [http://127.0.0.1:8766/](http://127.0.0.1:8766/). `/` is the landing page, `/check.html` scores a point, `/certificate.html` is the printable sheet, `/cases/palisades.html` and `/cases/awka.html` are the two case studies, `/method.html` is the method, and `/disclaimer.html` is the disclaimer.

```bash
node circuit/build.mjs
```

You should see `"ok": true`, `"combinations": 512`, `"failures": 0`, and `"gates": 195`. That rebuilds `circuit/plotpass-score.blif`, the JSON netlist, and the circuit notes. It does not call a chain.

On Check, the Pacific Palisades and Awka South presets always complete a score. Live APIs are tried first. If a live call fails, the preset falls back to values measured on 2026-12-01 and labels them `cached from <source>, 1 December 2026`. A missing source is never invented as a quiet low bin.

## What a judge runs

From a checkout:

1. `python3 -m http.server 8766` and open [http://127.0.0.1:8766/](http://127.0.0.1:8766/).
2. Confirm the home card is the Palisades preset: slope **12.9%**, rain **588 mm / 2025**, loam soil, **91 m** to Temescal Creek, score **9 / 17**, class High, labelled a local mock.
3. Open Check, leave the Palisades preset selected, and press **Score this place**. Confirm class High and score 9. Soil and water may show as cached if SoilGrids or Overpass fail. The cache is a named source and a date, not a made-up bin.
4. Open the certificate. Confirm the same bins, the same score, and that fetching is described as off-chain.
5. Switch to the **Awka western ridge** preset at `6.16792°N, 7.01680°E`. Confirm slope **17.0%** (above 15%), rain **1,662 mm / 2025**, sandy loam, water **3,542 m**, score **11 / 17**, class High, disturbed flag off.
6. Open `cases/awka.html`. Confirm the finding: **1,161 (1.85%) of 62,677** mapped buildings sit on slopes above 15%.
7. `node circuit/build.mjs`. Confirm 512 combinations, 0 failures, 195 NAND gates.
8. Confirm `js/chain.js` has `XLAYER.circuits` and `XLAYER.circuitId` unset, so `eval()` is not called yet.

Nothing in those steps signs a transaction or spends OKB.

## The problem

A land score that cannot be re-run is just a picture. A circuit that invents a low soil bin when SoilGrids is down is worse. The bins have to come from named public layers, the function has to be small enough to tape out, and a missing input has to stay missing.

## What PlotPass does

PlotPass splits the work in two. The browser reads public elevation, rainfall, soil and water, and reduces each to a 2-bit bin (the burn-scar / disturbed flag is 1 bit, and is a manual toggle). A combinational TapeOut circuit, or the matching JavaScript reference, turns those nine bits into a 5-bit score and a 2-bit class.

> Fetching and binning happen off-chain. Only the scoring function is intended to run as a TapeOut circuit.

```
score = 2×slope + rain + soil + water + 2×disturbed   # 0–17
```

Class is 0 Low (0–4), 1 Moderate (5–8), 2 High (9–12), 3 Severe (13–17). The certificate prints the bins, the sources, the date, and whether the score came from a local mock or from `eval()`.

## Architecture

```mermaid
flowchart TB
    OM["Open-Meteo elevation and archive rain"] --> Bins["Browser bins"]
    SG["SoilGrids 0–5 cm, ISRIC"] --> Bins
    OSM["OpenStreetMap water"] --> Bins
    Bins --> Ref["js/circuit.js reference model"]
    Ref --> Cert["Certificate"]
    BLIF["circuit/plotpass-score.blif"] --> Canvas["tapeout.net"]
    Canvas --> Eval["X Layer eval, once a circuit ID exists"]
    Bins --> Eval
    Eval --> Cert
```

| Piece | What it does | Where |
| --- | --- | --- |
| Elevation / slope | 3×3 Open-Meteo 90 m grid, Horn slope percent | `js/data.js` |
| Rainfall | Open-Meteo archive, calendar year 2025 | `js/data.js` |
| Soil | SoilGrids 0–5 cm sand, silt, clay, with an ISRIC WMS fallback | `js/data.js` |
| Water | OpenStreetMap Overpass, with mirrors; presets cache a measured way | `js/data.js` |
| Reference model | The same function as the netlist, all 512 inputs | `js/circuit.js`, `circuit/build.mjs` |
| Chain client | Read-only `eval(uint256,bytes)` on X Layer. Mock until a circuit ID exists | `js/chain.js` |
| Check and certificate | Map, meters, presets, printable sheet | `check.html`, `certificate.html` |
| Netlist | 195 NAND, 9 in, 7 out, LSB-first packing | `circuit/plotpass-score.blif` |

Live Check prefers a fresh API response. Cached preset values are used only when that call fails.

## Case studies

| Place | Point | What the 2026-12-01 measurements say | Score |
| --- | --- | --- | --- |
| Pacific Palisades | 34.0450°N, 118.5325°W | Slope 12.92% (bin 2). Rain 587.8 mm in 2025 (bin 0). SoilGrids has no mean at the pin; the nearest cell with a value is 778 m away, loam, bin 1. 91 m to Temescal Creek (OSM way 1294884437, intermittent, in a culvert), bin 2. Disturbed flag on. | **9, High** |
| Awka South, western ridge | 6.16792°N, 7.01680°E | A building hotspot on slopes above 15% on the GLO-30 map. Open-Meteo 90 m slope 17.03% (bin 3). Rain 1,661.7 mm in 2025 (bin 3). Sandy loam at the SoilGrids cell that contains the pin (bin 2). 3,542 m to OSM way 332243424 (bin 0). Disturbed flag off. | **11, High** |

The Awka point is not the flat LGA centre. It sits on a western escarpment where mapped buildings already fall on the steep class. Across Awka South LGA, **1,161 (1.85%) of 62,677** mapped buildings sit on slopes above 15%. The map is `assets/awka-map-final.png` (Nwalo Chiedozie, November 2026): Copernicus GLO-30, Microsoft building footprints, Awka South LGA boundary. Those four slope classes are the bins the circuit uses.

The Palisades home card is the same 9 High result, including the 778 m SoilGrids caveat. It is not an illustrated soil value.

## The circuit

Slope bins are locked to the Awka map:

| Bin | Slope | Map class |
| --- | --- | --- |
| 0 | 0–5% | Flat |
| 1 | 5–10% | Gentle |
| 2 | 10–15% | Moderate |
| 3 | Above 15% | Steep |

Rain, for the last full calendar year: 0 if under 600 mm, 1 if 600–1,000 mm, 2 if 1,000–1,600 mm, 3 if above 1,600 mm. Water: 0 if farther than 500 m, 1 if 150–500 m, 2 if 50–150 m, 3 if under 50 m. Soil is a texture / erodibility bin from SoilGrids sand, silt and clay. The disturbed flag adds 2 to the score when it is on.

Nine input bits, packed LSB first: slope (2), rain (2), soil (2), water (2), disturbed (1). Seven output bits: score (5), then class (2). After constant-folding the netlist is 195 NAND gates, 1,365 bytes. `circuit/build.mjs` checks every input combination against `js/circuit.js`. The BLIF at `circuit/plotpass-score.blif` is the import file for [tapeout.net](https://www.tapeout.net/).

The Palisades preset packs to `0x9201`. The Awka western-ridge preset packs to `0x2f00`.

## TapeOut on X Layer

`js/chain.js` knows the X Layer (chain 196) view call `eval(uint256,bytes) returns (bytes)`, selector `0x934d06ea`, and will issue a read-only `eth_call` against `https://rpc.xlayer.tech` or `https://xlayerrpc.okx.com` once `XLAYER.circuits` and `XLAYER.circuitId` are set. Bits are packed LSB-first in each byte, matching the TapeOut convention.

Those two fields are unset. Until a netlist is taped out and a circuit ID is written in, Check scores with the JavaScript reference and labels the result a local mock. A later on-chain score that disagrees with the reference is reported as a mismatch. The default path never calls `tapeout()`, never asks for a signature, and never sends OKB.

The factory address in the client is `0x1f09DAeFA827f02CBb40967cc91b259763760761`. Docs have described `TAPEOUT_FEE()` as 0.0013 OKB plus gas. That fee is not paid from this repo. A shared processor is not assumed.

## Running it yourself

```bash
python3 -m http.server 8766
# open http://127.0.0.1:8766/

node circuit/build.mjs
```

No install step. Map tiles come from OpenStreetMap at runtime and are off-chain. They are disclosed in the map attribution and in the disclaimer.

To point Check at a live circuit later, set `processor`, `circuits`, and `circuitId` in `js/chain.js`. Leave them unset if you do not have one.

## Project layout

| Path | What it holds |
| --- | --- |
| `index.html`, `check.html`, `certificate.html` | Home, Check, printable certificate |
| `cases/` | Palisades and Awka South case studies |
| `method.html`, `disclaimer.html` | Method and disclaimer |
| `js/data.js` | Live fetches, bins, and the 2026-12-01 preset cache |
| `js/circuit.js` | Reference model and LSB-first packing |
| `js/chain.js` | Read-only `eval()` client and the mock fallback |
| `circuit/plotpass-score.blif` | Netlist for tapeout.net |
| `circuit/build.mjs` | Netlist builder and the 512-combination test |
| `assets/awka-map-final.png` | The finished Awka South slope-and-buildings map |
| `docs/demo-thumb.png` | The product still used in this README |
| `vendor/leaflet/`, `fonts/` | Vendored map library and typefaces |

## Known limitations

- This is not a cadastral survey, a geotechnical report, or advice about whether to buy, build, or insure. See `disclaimer.html`.
- Elevation is Copernicus GLO-90 through Open-Meteo. A 30 m or 10 m DEM can read a much steeper slope on the same ridge. Check always uses the 90 m method so a certificate can be reproduced.
- The Palisades pin cell has no SoilGrids mean. The cached soil value is the nearest cell with a mean, 778 m from the pin, and is labelled that way.
- SoilGrids REST is often slow or empty. The bake used the ISRIC WMS GetFeatureInfo / GeoTIFF path. Overpass is often over capacity. Preset water distances were measured from OSM way geometry in official map extracts.
- The disturbed / burn-scar flag is a manual toggle, not an official burn perimeter.
- Rainfall is one calendar year (2025), not a design storm or a climate projection. Rain and water bin edges are provisional.
- Until a circuit is taped out, scores come from the JavaScript reference model, not from `eval()`.
- OSM map tiles, and any live API call, are off-chain even when the scoring function later lives on X Layer. A DeWEB or GitHub Pages host does not make the inputs on-chain.
- Untagged water in OSM is a gap. A successful query that finds no water within the search radius is shown as missing, not as "far from water," unless a measured distance was cached for that preset.
