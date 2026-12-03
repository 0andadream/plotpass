# PlotPass

**A circuit decides whether money moves, not a person.**

## Look

![PlotPass mark: a plot boundary, hillside contours, a circuit pad, and a rust pass check](brand/plotpass-mark-512.png)

![PlotPass home: a circuit decides whether money moves; a Palisades point scores 9, class High](docs/demo-thumb.png)

Programmable trust for real-world assets. Land due diligence still lives in off-chain reports you have to take on trust. PlotPass reads public slope, soil, rainfall and distance to water, reduces them to coarse bins, and turns them into an environmental site-risk screening score with a TapeOut circuit on X Layer. It is not a universal land-safety rating. `eval()` is a free view. Risk Escrow settles only if the class is at or under a cap — or refunds if it is not. A lending, insurance, or tokenized-land protocol can gate on the certificate. No human committee decides; the circuit runs the agreed rules against disclosed inputs. Data is fetched off-chain and disclosed with its sources.

Check scores with a live TapeOut `eval()` on X Layer. The Risk Escrow and certificate contracts are deployed. Lock, claim, and mint on Check send a real transaction if a wallet is connected — the default commands still do not open a wallet and do not spend. Search any city, address, or `lat, lng`; the map flies there and runs the live check.

This is a static tree: relative paths, vendored Leaflet, fonts and JS. It is served live at [plotpass.up.railway.app](https://plotpass.up.railway.app/) and also from [GitHub Pages](https://0andadream.github.io/plotpass/). It can also be hosted on X Layer DeWEB.

Built during the [X Layer TapeOut Accelerate](https://web3.okx.com/xlayer/build-x-series) window (16 October 2026 through 7 December 2026, 23:59 UTC). The scoring function is the on-chain piece. Fetching and binning stay off-chain, and the certificate says so.


## Live on X Layer

Taped out and deployed on 2 December 2026 (Africa/Lagos) from `0x3750E5aa1F9361234F01a97d0D3B23561191B3fD`. Check calls `eval()` as a free view. A lock or claim on that page spends OKB.

| What | Address |
| --- | --- |
| Processor / circuits (evalTarget), circuitId **12** | [`0x39E44DbA62811E87fDe122CA4d6c082568a384D0`](https://www.oklink.com/xlayer/address/0x39E44DbA62811E87fDe122CA4d6c082568a384D0) |
| PlotPassCertificate | [`0x9a3B0C0d56E806a7E8422893b75E1c5b72f3a25E`](https://www.oklink.com/xlayer/address/0x9a3B0C0d56E806a7E8422893b75E1c5b72f3a25E) |
| PlotPassEscrow | [`0x84E24DefBa3aC927D9671488eaA39508953302EA`](https://www.oklink.com/xlayer/address/0x84E24DefBa3aC927D9671488eaA39508953302EA) |

Live `eval()`: Palisades `0x9201` → `0x49` (score 9, class High). Awka western ridge `0x2f00` → `0x4b` (score 11, class High).

| Step | Time (Africa/Lagos) | Transaction |
| --- | --- | --- |
| Mint 209 NAND on TapeFun | 08:22:01 | [`0x7c0ef6…0496`](https://www.oklink.com/xlayer/tx/0x7c0ef648154f3088ab28a98f1bca6b2c91ba0a824fe88aee55dc1b49898f0496) |
| Tape-out, circuitId 12 | 08:22:53 | [`0x7fa297…9399`](https://www.oklink.com/xlayer/tx/0x7fa297fa722c60de2baa16abbdc52e4fd64b0e55fa92332f7a836854e63b9399) |
| Deploy PlotPassCertificate | 08:23:10 | [`0x1bb2b3…0c82`](https://www.oklink.com/xlayer/tx/0x1bb2b3c485ea2d7f27d83e074e0a04076511b7a093fc8cfad18353e79d600c82) |
| Deploy PlotPassEscrow | 08:29:28 | [`0x0ead8f…1d68`](https://www.oklink.com/xlayer/tx/0x0ead8f1fafac0572dd1e34b8dcce1d3f90ac414b191af2555d6dba2b643b1d68) |

The public site is [plotpass.up.railway.app](https://plotpass.up.railway.app/) (also [0andadream.github.io/plotpass](https://0andadream.github.io/plotpass/)). Signing notes are in `DEPLOY.md`.


## Live demo transactions

Broadcast on 2 December 2026 (Africa/Lagos) from the demo wallet [`0xD4f394B9296f1904A4dccceBF50ae4083398d873`](https://www.oklink.com/xlayer/address/0xD4f394B9296f1904A4dccceBF50ae4083398d873). Palisades uses the published bins `0x9201` (score 9, class High). Awka uses live Check bins `0x2f00` (score 11, class High). Each lock was 0.002 OKB. High-cap claims released; the Moderate-cap claim refunded. `verify(1)` returned `valid = true`.

| Step | Time (Africa/Lagos) | Transaction |
| --- | --- | --- |
| Palisades High cap lock (deposit 1) | 08:58:59 | [`0xbec7fa…40a8`](https://www.oklink.com/xlayer/tx/0xbec7fa078cc90fad3606bf6eca447ff7872f650d8717bd8d2b1a8c622c8640a8) |
| Claim — release | 08:59:03 | [`0x017ce3…6041`](https://www.oklink.com/xlayer/tx/0x017ce37914f9a89ed908c173675956acdb8b9117f69b6f4029675a3b62546041) |
| Palisades Moderate cap lock (deposit 2) | 08:59:07 | [`0x096e58…79ad`](https://www.oklink.com/xlayer/tx/0x096e58efd858c0d7f4cf3d35f89b588977f4ff176f1d527387f2023336e379ad) |
| Claim — refund | 08:59:09 | [`0x22bab7…4989`](https://www.oklink.com/xlayer/tx/0x22bab7ff47c15604be25befe73e1a06d27fab3c7b8a4809e9e9ba97aa0bc4989) |
| Mint certificate, tokenId 1 | 08:59:11 | [`0x9349d2…9710`](https://www.oklink.com/xlayer/tx/0x9349d2b713bf21e1677bdc3924b8f66e35b50da4e958bcf408801abe24359710) |
| Awka High cap lock (deposit 3) | 08:59:15 | [`0xa1b382…6562`](https://www.oklink.com/xlayer/tx/0xa1b382b8b32f9db27aa09f06d2767be77601dd1c40509f2017fea8b8bdfd6562) |
| Claim — release | 08:59:19 | [`0x444693…81ab`](https://www.oklink.com/xlayer/tx/0x444693321dde051c8e3111e59215884d3010ab4126361d92d7738411edcc81ab) |

`plotId` Palisades `0xef7b6eb547b76186881d06c611f39e8c015a6344dcfbb3f2eadb183cbdec0858`. Awka `0x94f5dd6b54c2d9688e3f4c281bbc0d54349d2f757d73da0e57ad289e761b5847`.

## Live demo transactions (via the app UI)

These were signed through the Check page itself, not a script calling the contracts. The page ran in headless Chrome at 1920×1080. An injected EIP-1193 wallet (`window.ethereum` / `window.okxwallet`) showed a generic "Confirm transaction" popup, and the cursor pressed Confirm. The key stayed in the Node process and never entered the page. Wallet [`0xD4f3…d873`](https://www.oklink.com/xlayer/address/0xD4f394B9296f1904A4dccceBF50ae4083398d873). Plot: Awka western-ridge preset, live bins `0x2f00`, score 11, class High. Each lock was 0.002 OKB. Broadcast on 2 December 2026 (Africa/Lagos). The screen recording of this run is the footage used in the demo video.

| Step in the UI | Time (Africa/Lagos) | Result | Transaction |
| --- | --- | --- | --- |
| Lock with High cap (deposit 6) | 09:47:50 | Locked | [`0x2f846a…af41`](https://www.oklink.com/xlayer/tx/0x2f846a27b0362063f243f351ff35d5a787d2319cb9fa21653fbcc1981ffdaf41) |
| Claim | 09:48:00 | Released (class 2 ≤ cap 2) | [`0x0549aa…706a`](https://www.oklink.com/xlayer/tx/0x0549aa8205f073154c1af04ea6a9f2d2cec48b46cf513fdc263031dc5471706a) |
| Lock with Moderate cap (deposit 7) | 09:48:09 | Locked | [`0x3eb61c…8626`](https://www.oklink.com/xlayer/tx/0x3eb61c7def2f3a9c3d5b03e521d3ef868d18023e9e24da6ed4e24e23ce238626) |
| Claim | 09:48:18 | Refunded (class 2 > cap 1) | [`0x9ee6b3…f7d0`](https://www.oklink.com/xlayer/tx/0x9ee6b3409ebf1573fc5192319e559692d528429d41694399b083d126cc99f7d0) |
| Mint certificate NFT (tokenId 3) | 09:48:28 | `verify(3)` valid | [`0x5a7fa3…835a`](https://www.oklink.com/xlayer/tx/0x5a7fa3c091b523a396f98b72040898e76a813bb62d614d97701378944047835a) |

An earlier run of the same UI flow at 09:41–09:42 (deposits 4 and 5, tokenId 2) also succeeded: [`0x3223cf…8d15`](https://www.oklink.com/xlayer/tx/0x3223cf57b7ea559395f28a334d98a66c260bcda7e4a36eaf27ad06b34d958d15), [`0xb96e27…660d`](https://www.oklink.com/xlayer/tx/0xb96e273d6d9ac16dd8f506e6a9c788fe6e3d48b209cc1d598f0055bba805660d), [`0x72bfe1…bffd`](https://www.oklink.com/xlayer/tx/0x72bfe1cf80cd7bd2c19dc95c23367f3d385242046f71c87af092f917d908bffd), [`0x9029b8…fe2b`](https://www.oklink.com/xlayer/tx/0x9029b81cf4f3e063c930b00a8e418e2cb153b7ec8e6613f48d3286c18b6afe2b), [`0xc20e43…a0da`](https://www.oklink.com/xlayer/tx/0xc20e43d6f81cdd922157ab1201d29aa722df77d3515408d03e2567c73016a0da). That recording was not used, because the Carto streets tiles in it showed an API-key watermark (fixed in `f8c9f1e`).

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
2. Confirm the hero reads **A circuit decides whether money moves, not a person**, and that the home card is still the Palisades preset: slope **12.9%**, rain **588 mm / 2025**, loam soil, **91 m** to Temescal Creek, score **9 / 17**, class High, labelled a live circuit.
3. Open Check, leave the Palisades preset selected, and press **Score this place**. Confirm class High and score 9, labelled as an on-chain `eval()`. Soil and water may show as cached if SoilGrids or Overpass fail. The cache is a named source and a date, not a made-up bin.
4. In the Check search box, try a city (Lagos or Kathmandu) and a pasted `lat, lng`. The map should fly there and run a live score. A junk query should say that nothing matched, not invent a point.
5. Open the certificate. Confirm the same bins, the same score, and that fetching is described as off-chain.
6. Switch to the **Awka western ridge** preset at `6.16792°N, 7.01680°E`. Confirm slope **17.0%** (above 15%), rain **1,662 mm / 2025**, sandy loam, water **3,542 m**, score **11 / 17**, class High, disturbed flag off.
7. Open `cases/awka.html`. Confirm there is a live Leaflet map centred on Awka, a slope overlay, and a pin on the western-ridge preset. Clicking the pin opens the Awka preset in Check; clicking any other point opens Check at that coordinate and runs the live score. Confirm the finding, as text: **1,161 (1.85%) of 62,677** mapped buildings sit on slopes above 15% (Nwalo Chiedozie, November 2026). There is no still of the QGIS map.
8. On Check, after a Palisades score, look at **Lock a demo deposit**. The pill should read **On-chain**. Do **not** press Lock or Mint unless you intend to spend OKB on X Layer. The default amount is 0.002 OKB. On Palisades, a High cap would release to the beneficiary and a Moderate cap would refund the depositor.
9. `cd contracts && forge test`. Confirm 24 tests passed, including all 512 mock `eval()` inputs, revoke, supersede, escrow binding and immutability.
10. `node circuit/build.mjs`. Confirm 512 combinations, 0 failures, 209 NAND gates.
11. Confirm `js/chain.js` has `XLAYER.circuits` = `0x39E44DbA62811E87fDe122CA4d6c082568a384D0` and `XLAYER.circuitId` = `12`, and `js/escrow.js` has the live escrow and certificate addresses from the table above.

Steps 1–10 do not sign a transaction or spend OKB if you do not connect a wallet or press Lock, Claim, or Mint.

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
    Canvas --> Eval["X Layer eval, circuit 12"]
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
| Chain client | Read-only `eval(uint256,bytes)` on X Layer against circuit 12 | `js/chain.js` |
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

`js/chain.js` points at TapeFun `0x39E44DbA62811E87fDe122CA4d6c082568a384D0`, circuitId 12. Check issues a read-only `eth_call` for `eval()`. If the chain result disagrees with the JavaScript reference, the page reports a mismatch. The default path never calls `tapeout()` and never sends OKB unless you connect a wallet and press Lock, Claim, or Mint.

The factory address in the client is `0x1f09DAeFA827f02CBb40967cc91b259763760761`. Live `TAPEOUT_FEE()` on 2 December 2026 was 0.0013 OKB exactly, plus a 0.00066 OKB native protocol fee to mint NAND on older public processors. Those fees are already paid. You did not need to own a processor to tape out. Creating a new CPU still costs 0.1 BEM, which this repo does not buy or approve.

## Risk escrow

`PlotPassEscrow` locks native OKB (or an ERC-20) against packed bins, a beneficiary, a maximum class (0–3), a deadline, and a plotId plus sourcesHash. Those last two are bound at deposit: the buyer cannot change the cap or bins afterwards, and the seller cannot substitute a different set of bins. `claim()` is a state-changing call that reads TapeOut `eval()` as a view. If the returned class is at or under the cap, the funds go to the beneficiary; otherwise they are refunded to the depositor. After the deadline, `claim()` always refunds, even if the class would have released. The contract is reentrancy-safe and follows checks-effects-interactions.

`PlotPassCertificate` is a minimal ERC-721. `mint` calls the same `eval()` and stores circuit ID and version, packed bins, score, class, plotId (keccak of lat/lng E6, or of a parcel ref), lat/lng E6, sourcesHash (keccak of the sources + collection dates JSON), and `assessedAt`. Only the issuer can `revoke` or `supersede` a token. `verify(tokenId)` returns all of that for a third-party protocol. Escrow’s `mintCertificate` passes the plotId and sourcesHash that were bound at lock.

Foundry tests in `contracts/test` use a `MockProcessor` that mirrors `js/circuit.js`. They cover all 512 inputs, a Palisades High-cap release, a Moderate-cap refund, a deadline refund, an ERC-20 lock, a reentrancy attempt on `claim`, revoke, supersede, escrow binding, and immutability after lock and mint.

```bash
cd contracts && forge test
```

The Check and Certificate pages have a **Lock a demo deposit** panel: injected EIP-1193 wallet, add or switch to X Layer (196), High cap and Moderate cap buttons, then claim or mint. The panel is live. Connecting a wallet and pressing Lock, Claim, or Mint sends a real transaction. The default amount is 0.002 OKB.

Step-by-step tape-out and deploy notes, for Matt to sign from his own wallet, are in `DEPLOY.md`. The signing page is [`deploy.html`](https://0andadream.github.io/plotpass/deploy.html) (GitHub Pages, not linked from the public nav).

## Running it yourself

```bash
python3 -m http.server 8766
# open http://127.0.0.1:8766/

node circuit/build.mjs
```

No install step. Map tiles come from OpenStreetMap at runtime and are off-chain. They are disclosed in the map attribution and in the disclaimer.

Live addresses are already set in `js/chain.js` and `js/escrow.js`. See `DEPLOY.md` if you need to redeploy.

## Project layout

| Path | What it holds |
| --- | --- |
| `index.html`, `check.html`, `certificate.html` | Home, Check, printable certificate |
| `deploy.html`, `js/deploy.js`, `js/deploy-artifacts.js` | Wallet page to tape out and deploy (not in the public nav) |
| `cases/` | Palisades and Awka South case studies |
| `method.html`, `disclaimer.html` | Method and disclaimer |
| `js/data.js` | Live fetches, bins, and the 2026-12-01 preset cache |
| `js/circuit.js` | Reference model and LSB-first packing |
| `js/chain.js` | Read-only `eval()` client for circuit 12, with a reference fallback |
| `js/plotid.js` | Keccak-256, plotId from lat/lng E6 or a parcel ref, sourcesHash of the disclosed JSON |
| `js/escrow.js` | Wallet panel for live lock, claim, and mint |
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
- Check scores with the live TapeOut `eval()`. If that view fails, the page falls back to the JavaScript reference and labels the result a local mock. Lock, claim, and mint on Check spend OKB.
- The Awka slope overlay is a cached Copernicus GLO-30 raster recolored to PlotPass bins. It is not the live 90 m Check method, and it is not the published QGIS map. A click still scores through Open-Meteo 90 m.
- OSM map tiles, and any live API call, are off-chain even when the scoring function later lives on X Layer. A DeWEB or GitHub Pages host does not make the inputs on-chain.
- Untagged water in OSM is a gap. A successful query that finds no water within the search radius is shown as missing, not as "far from water," unless a measured distance was cached for that preset.
