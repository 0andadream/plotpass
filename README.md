# PlotPass

**A circuit decides whether money moves, not a person.**

## Look

![PlotPass home: a circuit decides whether money moves; a Palisades point scores 9, class High](docs/demo-thumb.png)

Programmable trust for real-world assets. Land due diligence still lives in off-chain reports you have to take on trust. PlotPass reads public slope, soil, rainfall and distance to water, reduces them to coarse bins, and turns them into an environmental site-risk screening score with a TapeOut circuit on X Layer. It is not a universal land-safety rating. `eval()` is a free view. Risk Escrow settles only if the class is at or under a cap — or refunds if it is not. A lending, insurance, or tokenized-land protocol can gate on the certificate. No human committee decides; the circuit runs the agreed rules against disclosed inputs. Data is fetched off-chain and disclosed with its sources.

Until a circuit ID is taped out, Check uses the published JavaScript reference model and labels the result a local mock. Until the escrow is deployed, that panel stays in mock mode and does not send a transaction. The default commands do not open a wallet and do not spend. Search any city, address, or `lat, lng`; the map flies there and runs the live check.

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

You should see `"ok": true`, `"combinations": 512`, `"failures": 0`, and `"gates": 209`. That rebuilds `circuit/plotpass-score.blif`, the JSON netlist, and the circuit notes. It does not call a chain.

On Check, the Pacific Palisades and Awka South presets always complete a score. Live APIs are tried first. If a live call fails, the preset falls back to values measured on 2026-12-01 and labels them `cached from <source>, 1 December 2026`. A missing source is never invented as a quiet low bin.

## What a judge runs

From a checkout:

1. `python3 -m http.server 8766` and open [http://127.0.0.1:8766/](http://127.0.0.1:8766/).
2. Confirm the hero reads **A circuit decides whether money moves, not a person**, and that the home card is still the Palisades preset: slope **12.9%**, rain **588 mm / 2025**, loam soil, **91 m** to Temescal Creek, score **9 / 17**, class High, labelled a local mock.
3. Open Check, leave the Palisades preset selected, and press **Score this place**. Confirm class High and score 9. Soil and water may show as cached if SoilGrids or Overpass fail. The cache is a named source and a date, not a made-up bin.
4. In the Check search box, try a city (Lagos or Kathmandu) and a pasted `lat, lng`. The map should fly there and run a live score. A junk query should say that nothing matched, not invent a point.
5. Open the certificate. Confirm the same bins, the same score, and that fetching is described as off-chain.
6. Switch to the **Awka western ridge** preset at `6.16792°N, 7.01680°E`. Confirm slope **17.0%** (above 15%), rain **1,662 mm / 2025**, sandy loam, water **3,542 m**, score **11 / 17**, class High, disturbed flag off.
7. Open `cases/awka.html`. Confirm there is a live Leaflet map centred on Awka, a slope overlay, and a pin on the western-ridge preset. Clicking the pin opens the Awka preset in Check; clicking any other point opens Check at that coordinate and runs the live score. Confirm the finding, as text: **1,161 (1.85%) of 62,677** mapped buildings sit on slopes above 15% (Nwalo Chiedozie, November 2026). There is no still of the QGIS map.
8. On Check, after a Palisades score, open **Lock a demo deposit**. Press **Lock with High cap** and **Lock with Moderate cap**. Both should run in mock mode, explain that High would pay the beneficiary and Moderate would refund, and send no transaction.
9. `cd contracts && forge test`. Confirm 24 tests passed, including all 512 mock `eval()` inputs, revoke, supersede, escrow binding and immutability.
10. `node circuit/build.mjs`. Confirm 512 combinations, 0 failures, 209 NAND gates.
11. Confirm `js/chain.js` has `XLAYER.circuits` and `XLAYER.circuitId` unset, and `js/escrow.js` has `CFG.escrow` and `CFG.certificate` unset.

Nothing in those steps signs a transaction or spends OKB.

## The problem

A land score that cannot be re-run is just a picture. A circuit that invents a low soil bin when SoilGrids is down is worse. The bins have to come from named public layers, the function has to be small enough to tape out, and a missing input has to stay missing.

## What PlotPass does

PlotPass splits the work in two. The browser reads public elevation, rainfall, soil and water, and reduces each to a 2-bit bin (the burn-scar / disturbed flag is 1 bit, and is a manual toggle). A combinational TapeOut circuit, or the matching JavaScript reference, turns those nine bits into a 5-bit score and a 2-bit class.

> Fetching and binning happen off-chain. Only the scoring function is intended to run as a TapeOut circuit.

```
score = 2×slope + rain + soil + water + 2×disturbed   # 0–17
```

Class is 0 Low (0–4), 1 Moderate (5–8), 2 High (9–12), 3 Severe (13–17). The number is an environmental site-risk screening score, not a universal land-safety rating. The certificate prints the bins, the sources, the date, the plotId, the sourcesHash, and whether the score came from a local mock or from `eval()`.

## Architecture

```mermaid
flowchart TB
    OM["Open-Meteo elevation and archive rain"] --> Bins["Browser bins"]
    SG["SoilGrids via ISRIC WMS / REST"] --> Bins
    OSM["OpenStreetMap water"] --> Bins
    Bins --> Ref["js/circuit.js reference model"]
    Ref --> Cert["Certificate"]
    BLIF["circuit/plotpass-score.blif"] --> Canvas["deploy.html or tapeout.net"]
    Canvas --> Eval["X Layer eval, once a circuit ID exists"]
    Bins --> Eval
    Eval --> Cert
    Eval --> Escrow["PlotPassEscrow claim"]
    Escrow --> Pay["Beneficiary or refund"]
```

| Piece | What it does | Where |
| --- | --- | --- |
| Elevation / slope | 3×3 Open-Meteo 90 m grid, Horn slope percent | `js/data.js` |
| Rainfall | Open-Meteo archive, calendar year 2025 | `js/data.js` |
| Soil | SoilGrids 0–5 cm sand, silt, clay via ISRIC WMS GetMap (GeoTIFF), with GetFeatureInfo and REST as fallbacks; nearest cell is labelled when the pin is empty | `js/data.js` |
| Water | OpenStreetMap Overpass, raced across mirrors; Natural Earth 1:50m coastline / rivers / lakes as a labelled coarse fallback | `js/data.js` |
| Reference model | The same function as the netlist, all 512 inputs | `js/circuit.js`, `circuit/build.mjs` |
| Chain client | Read-only `eval(uint256,bytes)` on X Layer. Mock until a circuit ID exists | `js/chain.js` |
| Risk escrow | Lock native OKB or an ERC-20 against packed bins, a max class, plotId and sourcesHash; `claim()` reads `eval()` | `contracts/src/PlotPassEscrow.sol`, `js/escrow.js` |
| Certificate NFT | ERC-721 that stores circuit ID and version, bins, score, class, plotId, lat/lng E6, sourcesHash, assessedAt; issuer can revoke or supersede; `verify(tokenId)` | `contracts/src/PlotPassCertificate.sol` |
| Check and certificate | Map, meters, presets, printable sheet, demo deposit panel | `check.html`, `certificate.html` |
| Netlist | 195 NAND, 9 in, 7 out, LSB-first packing | `circuit/plotpass-score.blif` |

Live Check prefers a fresh API response. Cached preset values are used only when that call fails, or when a live source has not answered within 8 seconds on a preset. On any other point, a live source that has not answered within 15 seconds is left missing — never invented as a quiet low bin.


## Use cases

These are intended uses, not warranties. The result is an environmental site-risk screening score from public layers. It is not a survey, a loss model, or a decision to lend, insure, tokenize, or build.

**Agricultural lending.** A lender can lock a deposit against a plot’s packed bins and a maximum class. `claim()` settles only if `eval()` stays at or under the cap. `verify(tokenId)` returns plotId, sourcesHash and assessedAt so the loan file can point at the same disclosed inputs.

**Property insurance.** An insurer can gate a quote on class and on the disclosed sources, and the issuer can revoke or supersede a certificate if the assessment is withdrawn. That is a screening input, not a policy.

**RWA tokenization.** A tokenized-land or tokenized-yield protocol can require a live, unrevoked certificate bound to a plotId before treating a parcel as onboarded. Escrow binds plotId and sourcesHash at deposit, so the seller cannot swap in a different set of bins after funds are locked.

**Construction financing.** A draw or a site loan can use the same cap-and-claim path, with the disturbed flag and slope bins in the open. It does not replace a geotechnical report.

## Case studies

| Place | Point | What the 2026-12-01 measurements say | Score |
| --- | --- | --- | --- |
| Pacific Palisades | 34.0450°N, 118.5325°W | Slope 12.92% (bin 2). Rain 587.8 mm in 2025 (bin 0). SoilGrids has no mean at the pin; the nearest cell with a value is 778 m away, loam, bin 1. 91 m to Temescal Creek (OSM way 1294884437, intermittent, in a culvert), bin 2. Disturbed flag on. | **9, High** |
| Awka South, western ridge | 6.16792°N, 7.01680°E | A building hotspot on slopes above 15% on the GLO-30 map. Open-Meteo 90 m slope 17.03% (bin 3). Rain 1,661.7 mm in 2025 (bin 3). Sandy loam at the SoilGrids cell that contains the pin (bin 2). 3,542 m to OSM way 332243424 (bin 0). Disturbed flag off. | **11, High** |

The Awka point is not the flat LGA centre. It sits on a western escarpment where mapped buildings already fall on the steep class. Across Awka South LGA, **1,161 (1.85%) of 62,677** mapped buildings sit on slopes above 15% (Nwalo Chiedozie, November 2026; Copernicus GLO-30, Microsoft building footprints, Awka South LGA boundary). Those four slope classes are the bins the circuit uses. The case page is a live Leaflet map: a GLO-30 slope overlay, a pin on the western-ridge preset, and a click that opens Check at that point. The study still is not used as a figure.

The Palisades home card is the same 9 High result, including the 778 m SoilGrids caveat. It is not an illustrated soil value.

## The circuit

Slope bins are locked to the Awka study classes:

| Bin | Slope | Map class |
| --- | --- | --- |
| 0 | 0–5% | Flat |
| 1 | 5–10% | Gentle |
| 2 | 10–15% | Moderate |
| 3 | Above 15% | Steep |

Rain, for the last full calendar year: 0 if under 600 mm, 1 if 600–1,000 mm, 2 if 1,000–1,600 mm, 3 if above 1,600 mm. Water: 0 if farther than 500 m, 1 if 150–500 m, 2 if 50–150 m, 3 if under 50 m. Soil is a texture / erodibility bin from SoilGrids sand, silt and clay. The disturbed flag adds 2 to the score when it is on.

Nine input bits, packed LSB first: slope (2), rain (2), soil (2), water (2), disturbed (1). Seven output bits: score (5), then class (2). After constant-folding and 14 identity NAND hooks (so TapeOut `eval()` last-`nOut` signals are those seven bits) the netlist is 209 NAND gates, 1,463 bytes. `circuit/build.mjs` checks every input combination against `js/circuit.js`. The BLIF is at `circuit/plotpass-score.blif`. For a phone wallet, use [deploy.html](https://0andadream.github.io/plotpass/deploy.html) rather than the tapeout.net canvas.

The Palisades preset packs to `0x9201`. The Awka western-ridge preset packs to `0x2f00`.

## TapeOut on X Layer

`js/chain.js` knows the X Layer (chain 196) view call `eval(uint256,bytes) returns (bytes)`, selector `0x934d06ea`, and will issue a read-only `eth_call` against `https://rpc.xlayer.tech` or `https://xlayerrpc.okx.com` once `XLAYER.circuits` and `XLAYER.circuitId` are set. Bits are packed LSB-first in each byte, matching the TapeOut convention.

Those two fields are unset. Until a netlist is taped out and a circuit ID is written in, Check scores with the JavaScript reference and labels the result a local mock. A later on-chain score that disagrees with the reference is reported as a mismatch. The default path never calls `tapeout()`, never asks for a signature, and never sends OKB.

The factory address in the client is `0x1f09DAeFA827f02CBb40967cc91b259763760761`. Live `TAPEOUT_FEE()` on 2 December 2026 was 0.0013 OKB exactly, plus a 0.00066 OKB native protocol fee to mint NAND on older public processors. Those fees are not paid from this repo. You do not need to own a processor to tape out. Creating a new CPU now costs 0.1 BEM, which this repo also does not buy or approve. A shared processor is not assumed; the signing page lists public CPUs as an explicit choice.

## Risk escrow

`PlotPassEscrow` locks native OKB (or an ERC-20) against packed bins, a beneficiary, a maximum class (0–3), a deadline, and a plotId plus sourcesHash. Those last two are bound at deposit: the buyer cannot change the cap or bins afterwards, and the seller cannot substitute a different set of bins. `claim()` is a state-changing call that reads TapeOut `eval()` as a view. If the returned class is at or under the cap, the funds go to the beneficiary; otherwise they are refunded to the depositor. After the deadline, `claim()` always refunds, even if the class would have released. The contract is reentrancy-safe and follows checks-effects-interactions.

`PlotPassCertificate` is a minimal ERC-721. `mint` calls the same `eval()` and stores circuit ID and version, packed bins, score, class, plotId (keccak of lat/lng E6, or of a parcel ref), lat/lng E6, sourcesHash (keccak of the sources + collection dates JSON), and `assessedAt`. Only the issuer can `revoke` or `supersede` a token. `verify(tokenId)` returns all of that for a third-party protocol. Escrow’s `mintCertificate` passes the plotId and sourcesHash that were bound at lock.

Foundry tests in `contracts/test` use a `MockProcessor` that mirrors `js/circuit.js`. They cover all 512 inputs, a Palisades High-cap release, a Moderate-cap refund, a deadline refund, an ERC-20 lock, a reentrancy attempt on `claim`, revoke, supersede, escrow binding, and immutability after lock and mint.

```bash
cd contracts && forge test
```

The Check and Certificate pages have a **Lock a demo deposit** panel: injected EIP-1193 wallet, add or switch to X Layer (196), High cap and Moderate cap buttons, then claim or mint. Until `CFG.escrow` and `CFG.certificate` in `js/escrow.js` are set, the panel is clearly labelled mock mode and does not send a transaction.

Step-by-step tape-out and deploy notes, for Matt to sign from his own wallet, are in `DEPLOY.md`. The signing page is [`deploy.html`](https://0andadream.github.io/plotpass/deploy.html) (GitHub Pages, not linked from the public nav).

## Running it yourself

```bash
python3 -m http.server 8766
# open http://127.0.0.1:8766/

node circuit/build.mjs
```

No install step. Map tiles come from OpenStreetMap at runtime and are off-chain. They are disclosed in the map attribution and in the disclaimer.

To point Check at a live circuit later, set `processor`, `circuits`, and `circuitId` in `js/chain.js`, and the escrow / certificate addresses in `js/escrow.js`. Leave them unset if you do not have them. See `DEPLOY.md` and `deploy.html`.

## Project layout

| Path | What it holds |
| --- | --- |
| `index.html`, `check.html`, `certificate.html` | Home, Check, printable certificate |
| `deploy.html`, `js/deploy.js`, `js/deploy-artifacts.js` | Wallet page to tape out and deploy (not in the public nav) |
| `cases/` | Palisades and Awka South case studies |
| `method.html`, `disclaimer.html` | Method and disclaimer |
| `js/data.js` | Live fetches, bins, and the 2026-12-01 preset cache |
| `js/circuit.js` | Reference model and LSB-first packing |
| `js/chain.js` | Read-only `eval()` client and the mock fallback |
| `js/plotid.js` | Keccak-256, plotId from lat/lng E6 or a parcel ref, sourcesHash of the disclosed JSON |
| `js/escrow.js` | Wallet panel for lock, claim, and mint; mock until addresses are set |
| `js/geocode.js` | Worldwide place search: Open-Meteo, Nominatim fallback, `lat, lng` paste |
| `js/awka-map.js` | Live Awka case map, GLO-30 slope overlay, western-ridge pin |
| `contracts/` | PlotPassEscrow, PlotPassCertificate, Foundry tests, and the deploy script |
| `DEPLOY.md` | Tape-out and deploy steps for Matt to sign |
| `circuit/plotpass-score.blif` | Netlist (209 NAND). Prefer `deploy.html` over the tapeout.net canvas on mobile |
| `circuit/build.mjs` | Netlist builder and the 512-combination test |
| `assets/awka-slope-overlay.png` | Cached GLO-30 slope overlay for the live Awka map (no buildings) |
| `docs/demo-thumb.png` | The product still used in this README |
| `vendor/leaflet/`, `fonts/` | Vendored map library and typefaces |

## Known limitations

- This is not a cadastral survey, a geotechnical report, or advice about whether to buy, build, or insure. See `disclaimer.html`.
- Elevation is Copernicus GLO-90 through Open-Meteo. A 30 m or 10 m DEM can read a much steeper slope on the same ridge. Check always uses the 90 m method so a certificate can be reproduced.
- The Palisades pin cell has no SoilGrids mean. The cached soil value is the nearest cell with a mean, 778 m from the pin, and is labelled that way.
- SoilGrids REST is often slow or empty. Live soil uses ISRIC WMS GetMap GeoTIFF first, then GetFeatureInfo and REST, and labels the distance when the nearest cell is not the pin. Overpass is often over capacity; mirrors are raced, and a bundled Natural Earth 1:50m layer is used only as a labelled coarse fallback. Preset water distances were measured from OSM way geometry in official map extracts.
- The disturbed / burn-scar flag is a manual toggle, not an official burn perimeter.
- Rainfall is one calendar year (2025), not a design storm or a climate projection. Rain and water bin edges are provisional.
- Until a circuit is taped out, scores come from the JavaScript reference model, not from `eval()`. The escrow and certificate contracts are tested locally and are not deployed from this repo.
- The Awka slope overlay is a cached Copernicus GLO-30 raster recolored to PlotPass bins. It is not the live 90 m Check method, and it is not the published QGIS map. A click still scores through Open-Meteo 90 m.
- OSM map tiles, and any live API call, are off-chain even when the scoring function later lives on X Layer. A DeWEB or GitHub Pages host does not make the inputs on-chain.
- Untagged water in OSM is a gap. A successful query that finds no water within the search radius is shown as missing, not as "far from water," unless a measured distance was cached for that preset.
