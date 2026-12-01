/* Browser data layer: Open-Meteo, SoilGrids, Overpass, with baked presets. */
(function (global) {
  const SLOPE_BINS = [
    { bin: 0, label: "0–5%", max: 5 },
    { bin: 1, label: "5–10%", max: 10 },
    { bin: 2, label: "10–15%", max: 15 },
    { bin: 3, label: "Above 15%", max: Infinity }
  ];
  const RAIN_BINS = [
    { bin: 0, label: "< 600 mm", max: 600 },
    { bin: 1, label: "600–1,000 mm", max: 1000 },
    { bin: 2, label: "1,000–1,600 mm", max: 1600 },
    { bin: 3, label: "> 1,600 mm", max: Infinity }
  ];
  const WATER_BINS = [
    { bin: 0, label: "> 500 m", min: 500 },
    { bin: 1, label: "150–500 m", min: 150 },
    { bin: 2, label: "50–150 m", min: 50 },
    { bin: 3, label: "< 50 m", min: 0 }
  ];

  function slopeBin(pct) {
    if (pct < 5) return 0;
    if (pct < 10) return 1;
    if (pct < 15) return 2;
    return 3;
  }
  function rainBin(mm) {
    if (mm < 600) return 0;
    if (mm < 1000) return 1;
    if (mm < 1600) return 2;
    return 3;
  }
  function waterBin(m) {
    if (m > 500) return 0;
    if (m > 150) return 1;
    if (m > 50) return 2;
    return 3;
  }

  /* Baked 2026-12-01. Live fetch is preferred; these keep the two presets usable if an API fails. */
  /* Baked 1 December 2026 (Africa/Lagos). Live fetch is preferred; cache is used only if the live call fails. All values are from named public sources — nothing is invented. */
  const PRESETS = {
    palisades: {
      id: "palisades",
      name: "Pacific Palisades",
      region: "Santa Monica Mountains, Los Angeles",
      lat: 34.045,
      lon: -118.5325,
      zoom: 14,
      disturbed: true,
      baked: {
        fetched: "2026-12-01",
        fetched_label: "1 December 2026",
        elevation_m: 85,
        slope_pct: 12.92,
        slope_bin: 2,
        slope_note: "Open-Meteo Elevation (Copernicus GLO-90), Horn slope on a 3×3 90 m grid",
        rain_mm: 587.8,
        rain_year: 2025,
        rain_bin: 0,
        soil: {
          bin: 1,
          label: "loam · sand 44% · silt 31% · clay 25%",
          sand: 44.2,
          silt: 31.2,
          clay: 24.7,
          cell: { lat: 34.0515, lon: -118.52938, distance_m: 778 },
          cached_from: "SoilGrids 0–5 cm mean (ISRIC WMS)",
          cached_date: "1 December 2026",
          source: "Cached from SoilGrids 0–5 cm mean (ISRIC WMS), 1 December 2026 · nearest cell with a mean, 778 m from the pin (the pin cell has no value)"
        },
        water: {
          bin: 2,
          distance_m: 91,
          label: "91 m · Temescal Creek",
          osm_way: 1294884437,
          osm_name: "Temescal Creek",
          cached_from: "OpenStreetMap",
          cached_date: "1 December 2026",
          source: "Cached from OpenStreetMap, 1 December 2026 · 91 m to Temescal Creek (way 1294884437, intermittent stream in a culvert)"
        }
      }
    },
    awka: {
      id: "awka",
      name: "Awka South · western ridge",
      region: "Escarpment with buildings on slopes above 15%, Awka South LGA, Anambra State",
      lat: 6.16792,
      lon: 7.0168,
      zoom: 15,
      disturbed: false,
      baked: {
        fetched: "2026-12-01",
        fetched_label: "1 December 2026",
        elevation_m: 188,
        slope_pct: 17.03,
        slope_bin: 3,
        slope_note: "Open-Meteo Elevation (Copernicus GLO-90), Horn slope on a 3×3 90 m grid · western-ridge building hotspot from the Awka South map",
        rain_mm: 1661.7,
        rain_year: 2025,
        rain_bin: 3,
        soil: {
          bin: 2,
          label: "sandy loam · sand 65% · silt 18% · clay 17%",
          sand: 64.7,
          silt: 18.2,
          clay: 17.1,
          cell: { lat: 6.1680573, lon: 7.0164152, distance_m: 45 },
          cached_from: "SoilGrids 0–5 cm mean (ISRIC WMS GetFeatureInfo)",
          cached_date: "1 December 2026",
          source: "Cached from SoilGrids 0–5 cm mean (ISRIC WMS GetFeatureInfo), 1 December 2026 · cell containing the pin"
        },
        water: {
          bin: 0,
          distance_m: 3542,
          label: "3,542 m to OSM water",
          osm_way: 332243424,
          cached_from: "OpenStreetMap",
          cached_date: "1 December 2026",
          source: "Cached from OpenStreetMap, 1 December 2026 · 3,542 m to an unnamed water body (way 332243424)"
        }
      }
    }
  };


  function withTimeout(promise, ms, label) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(label + " timed out")), ms);
      promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
    });
  }

  function tidyError(e, fallback) {
    const msg = (e && e.message) || String(e || fallback || "request failed");
    if ((e && e.name === "AbortError") || /abort/i.test(msg)) return "request timed out";
    if (/unexpected token/i.test(msg) || /<!doctype/i.test(msg)) return "service returned a non-JSON error page";
    return msg;
  }

  function fmtM(m) {
    const n = Math.round(m);
    if (n < 1000) return n + " m";
    if (n < 10000) return (n / 1000).toFixed(2) + " km";
    return (n / 1000).toFixed(1) + " km";
  }

  function withBudget(promise, ms) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("request timed out")), ms);
      promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
    });
  }

  async function getJson(url, timeout, opts) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout || 8000);
    try {
      const res = await fetch(url, Object.assign({ signal: ctrl.signal }, opts || {}));
      if (!res.ok) throw new Error("HTTP " + res.status);
      const text = await res.text();
      try { return JSON.parse(text); }
      catch (e) { throw new Error("service returned a non-JSON error page"); }
    } catch (e) {
      throw new Error(tidyError(e));
    } finally {
      clearTimeout(t);
    }
  }

  async function getBytes(url, timeout, opts) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout || 8000);
    try {
      const res = await fetch(url, Object.assign({ signal: ctrl.signal }, opts || {}));
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.arrayBuffer();
    } catch (e) {
      throw new Error(tidyError(e));
    } finally {
      clearTimeout(t);
    }
  }

  async function decompress(bytes, format) {
    if (typeof DecompressionStream !== "function") {
      throw new Error("DecompressionStream is not available in this browser");
    }
    const ds = new DecompressionStream(format);
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return await new Response(stream).arrayBuffer();
  }

  function cellDeg(lat, metres) {
    const dlat = metres / 111320;
    const dlon = metres / (111320 * Math.cos((lat * Math.PI) / 180));
    return { dlat, dlon };
  }

  function hornSlopePercent(grid /* 3x3, row 0 is south */, cellM) {
    const z = grid;
    const dzdx = ((z[0][2] + 2 * z[1][2] + z[2][2]) - (z[0][0] + 2 * z[1][0] + z[2][0])) / (8 * cellM);
    const dzdy = ((z[2][0] + 2 * z[2][1] + z[2][2]) - (z[0][0] + 2 * z[0][1] + z[0][2])) / (8 * cellM);
    return 100 * Math.hypot(dzdx, dzdy);
  }

  async function fetchSlope(lat, lon) {
    const cell = 90;
    const { dlat, dlon } = cellDeg(lat, cell);
    const lats = [], lons = [];
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        lats.push(+(lat + i * dlat).toFixed(6));
        lons.push(+(lon + j * dlon).toFixed(6));
      }
    }
    const url = "https://api.open-meteo.com/v1/elevation?latitude=" + lats.join(",") + "&longitude=" + lons.join(",");
    const data = await getJson(url, 8000);
    const e = data.elevation;
    if (!e || e.length < 9 || e.some((v) => v == null)) throw new Error("incomplete elevation grid");
    const grid = [e.slice(0, 3), e.slice(3, 6), e.slice(6, 9)];
    const pct = hornSlopePercent(grid, cell);
    return {
      status: "ok",
      source: "Open-Meteo Elevation (Copernicus GLO-90)",
      elevation_m: e[4],
      slope_pct: Math.round(pct * 100) / 100,
      bin: slopeBin(pct),
      raw: e
    };
  }

  async function fetchRain(lat, lon) {
    const url = "https://archive-api.open-meteo.com/v1/archive?latitude=" + lat + "&longitude=" + lon +
      "&start_date=2025-01-01&end_date=2025-12-31&daily=precipitation_sum&timezone=auto";
    const data = await getJson(url, 8000);
    const days = (data.daily && data.daily.precipitation_sum) || [];
    if (!days.length) throw new Error("no rainfall series");
    const mm = days.reduce((s, v) => s + (v || 0), 0);
    return {
      status: "ok",
      source: "Open-Meteo Archive, calendar year 2025",
      rain_mm: Math.round(mm * 10) / 10,
      year: 2025,
      days: days.length,
      bin: rainBin(mm)
    };
  }

  function textureBin(sand, silt, clay) {
    /* Simple erodibility from USDA-ish texture. Inputs are percent. */
    if (sand == null || silt == null || clay == null) return null;
    if (sand >= 70 && clay < 15) return 3; /* sand, loamy sand */
    if (silt >= 80 && clay < 12) return 3; /* silt */
    if (clay >= 40) return 0; /* clays, more resistant */
    if (clay >= 27 && sand <= 45) return 0;
    if (silt >= 50) return 2; /* silt loam / silty */
    if (sand >= 45 && clay < 20) return 2; /* sandy loam */
    return 1;
  }

  function textureName(sand, silt, clay) {
    if (clay >= 40) {
      if (silt >= 40) return "silty clay";
      if (sand >= 45) return "sandy clay";
      return "clay";
    }
    if (clay >= 27 && sand <= 45) return silt >= 50 ? "silty clay loam" : "clay loam";
    if (silt >= 80 && clay < 12) return "silt";
    if (silt >= 50) return "silt loam";
    if (sand >= 85 && clay < 10) return "sand";
    if (sand >= 70 && clay < 15) return "loamy sand";
    if (sand >= 45 && clay < 20) return "sandy loam";
    if (sand >= 45 && clay < 35) return "sandy clay loam";
    return "loam";
  }

  function asPercents(sand, silt, clay) {
    if ([sand, silt, clay].some((v) => v == null || !isFinite(Number(v)))) return null;
    let s = Number(sand), i = Number(silt), c = Number(clay);
    if (s <= 0 || i <= 0 || c <= 0) return null;
    if (s >= 65535 || i >= 65535 || c >= 65535) return null;
    const sum = s + i + c;
    if (sum > 150) { s /= 10; i /= 10; c /= 10; }
    if (s + i + c < 80 || s + i + c > 120) return null;
    if (s > 100 || i > 100 || c > 100) return null;
    return { sand: s, silt: i, clay: c };
  }

  function soilResult(parts, source, cell) {
    const bin = textureBin(parts.sand, parts.silt, parts.clay);
    if (bin == null) return { status: "missing", reason: "Could not classify texture.", raw: parts };
    const label = textureName(parts.sand, parts.silt, parts.clay) +
      " · sand " + parts.sand.toFixed(0) +
      "% · silt " + parts.silt.toFixed(0) +
      "% · clay " + parts.clay.toFixed(0) + "%";
    return { status: "ok", source: source, bin: bin, label: label, raw: parts, cell: cell || null };
  }

  function soilFromFeature(data) {
    const layers = (data && data.properties && data.properties.layers) || [];
    const out = {};
    layers.forEach((ly) => {
      const v = ly.depths && ly.depths[0] && ly.depths[0].values && ly.depths[0].values.mean;
      const f = (ly.unit_measure && ly.unit_measure.d_factor) || 10;
      out[ly.name] = v == null ? null : v / f;
    });
    const parts = asPercents(out.sand, out.silt, out.clay);
    if (!parts) {
      return { status: "missing", reason: "SoilGrids REST returned no usable mean at this point.", raw: out };
    }
    return soilResult(parts, "SoilGrids 0–5 cm (ISRIC REST)");
  }

  async function inflateDeflate(bytes) {
    try { return await decompress(bytes, "deflate"); }
    catch (e) { return await decompress(bytes, "deflate-raw"); }
  }

  async function parseTiff16(buf) {
    const v = new DataView(buf);
    const b0 = v.getUint8(0), b1 = v.getUint8(1);
    const le = b0 === 0x49 && b1 === 0x49;
    if (!le && !(b0 === 0x4d && b1 === 0x4d)) throw new Error("not a TIFF");
    if (v.getUint16(2, le) !== 42) throw new Error("not a TIFF");
    const ifd = v.getUint32(4, le);
    const n = v.getUint16(ifd, le);
    const typeSize = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8 };
    const tags = {};
    for (let i = 0; i < n; i++) {
      const p = ifd + 2 + i * 12;
      const tag = v.getUint16(p, le);
      const typ = v.getUint16(p + 2, le);
      const count = v.getUint32(p + 4, le);
      const size = (typeSize[typ] || 4) * count;
      let off = p + 8;
      if (size > 4) off = v.getUint32(p + 8, le);
      const read = (j) => {
        const o = off + j * (typeSize[typ] || 4);
        if (typ === 3) return v.getUint16(o, le);
        if (typ === 4) return v.getUint32(o, le);
        if (typ === 12) return v.getFloat64(o, le);
        if (typ === 11) return v.getFloat32(o, le);
        return v.getUint32(o, le);
      };
      tags[tag] = count === 1 ? read(0) : Array.from({ length: count }, (_, j) => read(j));
    }
    const w = tags[256], h = tags[257];
    const bits = tags[258];
    if (bits !== 16) throw new Error("expected 16-bit TIFF, got " + bits);
    const tileW = tags[322] || w;
    const tileH = tags[323] || h;
    const pred = tags[317] || 1;
    let off = tags[324]; if (Array.isArray(off)) off = off[0];
    let nbytes = tags[325]; if (Array.isArray(nbytes)) nbytes = nbytes[0];
    const raw = await inflateDeflate(buf.slice(off, off + nbytes));
    const vals = new Uint16Array(raw.byteLength / 2);
    const dv = new DataView(raw);
    for (let i = 0; i < vals.length; i++) vals[i] = dv.getUint16(i * 2, true);
    if (pred === 2) {
      for (let row = 0; row < tileH; row++) {
        const base = row * tileW;
        for (let col = 1; col < tileW && base + col < vals.length; col++) {
          vals[base + col] = (vals[base + col] + vals[base + col - 1]) & 0xffff;
        }
      }
    }
    const tie = tags[33922] || [];
    const scale = tags[33550] || [];
    const west = tie[3], north = tie[4], sx = scale[0], sy = scale[1];
    if (west == null || north == null || !sx || !sy) throw new Error("TIFF is missing GeoTIFF tags");
    return { w: w, h: h, tileW: tileW, vals: vals, west: west, north: north, sx: sx, sy: sy };
  }

  function isricGetMapUrl(prop, lat, lon, d, n) {
    const bbox = (lon - d) + "," + (lat - d) + "," + (lon + d) + "," + (lat + d);
    return "https://maps.isric.org/mapserv?map=/map/" + prop + ".map" +
      "&SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap" +
      "&LAYERS=" + prop + "_0-5cm_mean&STYLES=default&SRS=EPSG:4326" +
      "&BBOX=" + bbox + "&WIDTH=" + n + "&HEIGHT=" + n + "&FORMAT=image/tiff";
  }

  async function fetchSoilTiff(lat, lon) {
    const d = 0.08;
    const n = 48;
    const props = ["sand", "silt", "clay"];
    const grids = await Promise.all(props.map(async (prop) => {
      const buf = await getBytes(isricGetMapUrl(prop, lat, lon, d, n), 5000);
      return parseTiff16(buf);
    }));
    const bands = { sand: grids[0], silt: grids[1], clay: grids[2] };
    const g = bands.clay;
    let best = null;
    for (let i = 0; i < g.h; i++) {
      for (let j = 0; j < g.w; j++) {
        const at = (band) => {
          const idx = i * band.tileW + j;
          return idx >= 0 && idx < band.vals.length ? band.vals[idx] : 0;
        };
        const parts = asPercents(at(bands.sand), at(bands.silt), at(bands.clay));
        if (!parts) continue;
        const clat = g.north - (i + 0.5) * g.sy;
        const clon = g.west + (j + 0.5) * g.sx;
        const dist = haversineM(lat, lon, clat, clon);
        if (!best || dist < best.dist) best = { parts, dist, lat: clat, lon: clon };
      }
    }
    if (!best) {
      return { status: "missing", reason: "ISRIC WMS GetMap had no valid SoilGrids 0–5 cm cell in a ~9 km window." };
    }
    const cell = { lat: best.lat, lon: best.lon, distance_m: Math.round(best.dist) };
    const src = cell.distance_m < 200
      ? "ISRIC WMS GetMap (SoilGrids 0–5 cm), cell containing the pin"
      : "ISRIC WMS GetMap (SoilGrids 0–5 cm), nearest cell " + fmtM(cell.distance_m) + " from the pin";
    return soilResult(best.parts, src, cell);
  }

  function readWmsValue(feat, prop) {
    const pr = (feat && feat.properties) || {};
    const keys = [
      prop + "_0-5cm_mean",
      "pixel_value",
      "GRAY_INDEX",
      "value",
      prop
    ];
    for (let i = 0; i < keys.length; i++) {
      if (pr[keys[i]] != null && isFinite(Number(pr[keys[i]]))) return Number(pr[keys[i]]);
    }
    return null;
  }

  function featureCell(feat, lat, lon) {
    const g = feat && feat.geometry;
    let clat = null, clon = null;
    if (g && g.type === "Point" && g.coordinates) {
      clon = g.coordinates[0];
      clat = g.coordinates[1];
    } else if (g && g.type === "Polygon" && g.coordinates && g.coordinates[0] && g.coordinates[0].length) {
      const ring = g.coordinates[0];
      let sx = 0, sy = 0, c = 0;
      ring.forEach((p) => { sx += p[0]; sy += p[1]; c++; });
      if (c) { clon = sx / c; clat = sy / c; }
    }
    if (clat == null || clon == null) return { distance_m: null };
    return { lat: clat, lon: clon, distance_m: Math.round(haversineM(lat, lon, clat, clon)) };
  }

  async function fetchSoilWmsBand(prop, lat, lon, d, timeout) {
    const bbox = (lon - d) + "," + (lat - d) + "," + (lon + d) + "," + (lat + d);
    /* INFO_FORMAT is pre-encoded: a literal + in application/geo+json is rejected as "geo json". */
    const url = "https://maps.isric.org/mapserv?map=/map/" + prop + ".map" +
      "&SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo" +
      "&LAYERS=" + prop + "_0-5cm_mean&QUERY_LAYERS=" + prop + "_0-5cm_mean" +
      "&STYLES=default&SRS=EPSG:4326&BBOX=" + bbox +
      "&WIDTH=101&HEIGHT=101&X=50&Y=50&INFO_FORMAT=application/geo%2Bjson";
    const data = await getJson(url, timeout || 5000);
    const feat = ((data && data.features) || [])[0];
    if (!feat) return { value: null };
    return { value: readWmsValue(feat, prop), cell: featureCell(feat, lat, lon) };
  }

  async function fetchSoilWmsAt(lat, lon, d, timeout) {
    const props = ["sand", "silt", "clay"];
    const rows = await Promise.all(props.map((p) => fetchSoilWmsBand(p, lat, lon, d, timeout)));
    const raw = { sand: rows[0].value, silt: rows[1].value, clay: rows[2].value };
    const parts = asPercents(raw.sand, raw.silt, raw.clay);
    if (!parts) return { status: "missing", reason: "ISRIC WMS GetFeatureInfo returned no usable texture.", raw: raw };
    const cell = rows[2].cell || rows[0].cell || rows[1].cell || null;
    const dist = cell && cell.distance_m != null ? cell.distance_m : null;
    const src = dist == null
      ? "ISRIC WMS GetFeatureInfo (SoilGrids 0–5 cm)"
      : (dist < 200
        ? "ISRIC WMS GetFeatureInfo (SoilGrids 0–5 cm), cell containing the pin"
        : "ISRIC WMS GetFeatureInfo (SoilGrids 0–5 cm), nearest cell " + fmtM(dist) + " from the pin");
    return soilResult(parts, src, cell);
  }

  async function fetchSoilWms(lat, lon) {
    /* Larger bboxes are a fallback when the pin cell is nodata; the cell distance is labelled. */
    let last = await fetchSoilWmsAt(lat, lon, 0.25, 5000);
    if (last.status === "ok") return last;
    last = await fetchSoilWmsAt(lat, lon, 0.8, 5000);
    return last;
  }

  async function fetchSoilRest(lat, lon) {
    const url = "https://rest.isric.org/soilgrids/v2.0/properties/query?lon=" + lon +
      "&lat=" + lat + "&property=clay&property=sand&property=silt&depth=0-5cm&value=mean";
    const data = await getJson(url, 5000);
    return soilFromFeature(data);
  }

  function isOk(part) {
    return part && part.status === "ok" && part.bin != null;
  }

  async function fetchSoil(lat, lon) {
    /* GetMap GeoTIFF is the reliable path. REST and GetFeatureInfo run in parallel / as fallback. Never invent a bin. */
    const tiffP = fetchSoilTiff(lat, lon).catch((e) => ({ status: "error", reason: tidyError(e) }));
    const restP = fetchSoilRest(lat, lon).catch((e) => ({ status: "error", reason: tidyError(e) }));
    const first = await Promise.race([
      tiffP.then((r) => isOk(r) ? r : Promise.reject()),
      restP.then((r) => isOk(r) ? r : Promise.reject())
    ]).catch(() => null);
    if (first) return first;
    const tiff = await tiffP;
    if (isOk(tiff)) return tiff;
    const rest = await restP;
    if (isOk(rest)) return rest;
    try {
      const wms = await fetchSoilWms(lat, lon);
      if (isOk(wms)) return wms;
      if (tiff.status === "missing") return tiff;
      if (rest.status === "missing") return rest;
      return wms;
    } catch (e) {
      if (tiff.status === "missing") return tiff;
      if (rest.status === "missing") return rest;
      const reasons = [tiff.reason, rest.reason, tidyError(e)].filter(Boolean);
      return { status: "error", reason: reasons.join(" · ") };
    }
  }

  function haversineM(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const p1 = lat1 * Math.PI / 180, p2 = lat2 * Math.PI / 180;
    const dp = (lat2 - lat1) * Math.PI / 180;
    const dl = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  /* Local equirectangular distance from the pin to a lon/lat segment. Fine for short edges. */
  function distToSegmentM(lat, lon, lat1, lon1, lat2, lon2) {
    const k = Math.cos((lat * Math.PI) / 180) * 111320;
    const ax = (lon1 - lon) * k, ay = (lat1 - lat) * 111320;
    const bx = (lon2 - lon) * k, by = (lat2 - lat) * 111320;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = 0;
    if (len2 > 0) t = Math.max(0, Math.min(1, (-ax * dx - ay * dy) / len2));
    return Math.hypot(ax + t * dx, ay + t * dy);
  }

  const OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.osm.ch/api/interpreter"
  ];

  function overpassQuery(lat, lon, radius) {
    const around = "(around:" + radius + "," + lat + "," + lon + ")";
    return "[out:json][timeout:6];(" +
      "way[\"waterway\"]" + around + ";" +
      "way[\"natural\"~\"^(water|bay|coastline)$\"]" + around + ";" +
      "way[\"landuse\"~\"^(reservoir|basin)$\"]" + around + ";" +
      "relation[\"natural\"~\"^(water|bay)$\"]" + around + ";" +
      ");out geom 50;";
  }

  function waterFromOsm(data, lat, lon, host) {
    const els = (data && data.elements) || [];
    let min = Infinity;
    let name = "";
    let way = null;
    els.forEach((el) => {
      const geom = el.geometry || [];
      if (!geom.length) return;
      let d = Infinity;
      for (let i = 0; i < geom.length; i++) {
        const p = geom[i];
        const next = geom[i + 1];
        const di = next
          ? distToSegmentM(lat, lon, p.lat, p.lon, next.lat, next.lon)
          : haversineM(lat, lon, p.lat, p.lon);
        if (di < d) d = di;
      }
      if (d < min) {
        min = d;
        way = el.id;
        name = (el.tags && (el.tags.name || el.tags.waterway || el.tags.natural || el.tags.landuse)) || "";
      }
    });
    if (!isFinite(min)) return { status: "empty", source: "OpenStreetMap Overpass (" + host + ")" };
    const m = Math.round(min);
    let label = fmtM(m);
    if (name) label += " · " + name;
    const src = "OpenStreetMap Overpass (" + host + ")" + (name ? " · " + name : "") +
      (way ? " · way " + way : "");
    return { status: "ok", source: src, distance_m: m, bin: waterBin(m), label: label, osm_way: way, osm_name: name || null, host: host };
  }

  function firstMatching(promises, pred) {
    return new Promise((resolve, reject) => {
      let pending = promises.length;
      let lastErr = null;
      let empty = 0;
      if (!pending) {
        reject(new Error("no endpoints"));
        return;
      }
      promises.forEach((p) => {
        p.then((v) => {
          if (pred(v)) {
            resolve(v);
            return;
          }
          empty++;
          pending--;
          if (pending === 0) resolve({ status: "empty", empty: empty });
        }, (e) => {
          lastErr = e;
          pending--;
          if (pending === 0) {
            if (empty) resolve({ status: "empty", empty: empty, reason: tidyError(lastErr) });
            else reject(lastErr);
          }
        });
      });
    });
  }

  async function fetchWaterOverpass(lat, lon) {
    const q = overpassQuery(lat, lon, 2500);
    const tries = OVERPASS.map(async (base) => {
      const host = base.replace(/^https:\/\//, "").replace(/\/.*$/, "");
      const data = await getJson(base + "?data=" + encodeURIComponent(q), 6000);
      return waterFromOsm(data, lat, lon, host);
    });
    return firstMatching(tries, (v) => v && v.status === "ok" && v.distance_m != null);
  }

  let neWater = null;
  let neWaterPromise = null;

  async function loadNeWater() {
    if (neWater) return neWater;
    if (neWaterPromise) return neWaterPromise;
    neWaterPromise = (async () => {
      const buf = await getBytes("data/ne-water.json.gz", 8000);
      const plain = await decompress(buf, "gzip");
      neWater = JSON.parse(new TextDecoder().decode(plain));
      return neWater;
    })();
    try {
      return await neWaterPromise;
    } catch (e) {
      neWaterPromise = null;
      throw e;
    }
  }

  function nearestNe(lat, lon, pack) {
    const groups = [
      { kind: "coastline", lines: pack.coast || [] },
      { kind: "river", lines: pack.rivers || [] },
      { kind: "lake", lines: pack.lakes || [] }
    ];
    let best = null;
    const latPad = 4, lonPad = 4 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    groups.forEach((g) => {
      g.lines.forEach((coords) => {
        /* Flat [lon, lat, lon, lat, …]. Skip lines whose bbox is far from the pin. */
        let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
        for (let i = 0; i < coords.length; i += 2) {
          const x = coords[i], y = coords[i + 1];
          if (x < minLon) minLon = x;
          if (x > maxLon) maxLon = x;
          if (y < minLat) minLat = y;
          if (y > maxLat) maxLat = y;
        }
        if (lon < minLon - lonPad || lon > maxLon + lonPad || lat < minLat - latPad || lat > maxLat + latPad) return;
        for (let i = 0; i + 3 < coords.length; i += 2) {
          const d = distToSegmentM(lat, lon, coords[i + 1], coords[i], coords[i + 3], coords[i + 2]);
          if (!best || d < best.dist) best = { dist: d, kind: g.kind };
        }
      });
    });
    return best;
  }

  async function fetchWaterNe(lat, lon) {
    const pack = await loadNeWater();
    const hit = nearestNe(lat, lon, pack);
    if (!hit) {
      return { status: "missing", reason: "Natural Earth 1:50m pack had no coastline, river or lake geometry to measure." };
    }
    const m = Math.round(hit.dist);
    const base = (pack.source || "Natural Earth 1:50m coastline, rivers and lakes") + " (coarse)";
    return {
      status: "ok",
      source: base + " · " + fmtM(m) + " to " + hit.kind,
      distance_m: m,
      bin: waterBin(m),
      label: fmtM(m) + " to " + hit.kind + " (coarse)",
      kind: hit.kind,
      coarse: true
    };
  }

  async function fetchWater(lat, lon) {
    /* Race Overpass mirrors. A fast empty reply is not treated as “no water”. */
    const neP = fetchWaterNe(lat, lon).catch((e) => ({ status: "error", reason: tidyError(e) }));
    let osm = null;
    try {
      osm = await fetchWaterOverpass(lat, lon);
    } catch (e) {
      osm = { status: "error", reason: tidyError(e) };
    }
    if (isOk(osm)) return osm;
    const ne = await neP;
    if (isOk(ne)) return ne;
    if (osm && osm.status === "empty") {
      return {
        status: "missing",
        reason: "No OSM water tagged within 2.5 km, and the Natural Earth fallback failed (" + (ne.reason || "unavailable") + "). That is not treated as far from water."
      };
    }
    return { status: "error", reason: [osm && osm.reason, ne && ne.reason].filter(Boolean).join(" · ") || "water lookup failed" };
  }

  function applyBaked(part, baked, field) {
    if (!baked) return part;
    const date = baked.fetched_label || baked.fetched;
    if (field === "slope" && baked.slope_pct != null) {
      return {
        status: "cached",
        source: "Cached from " + (baked.slope_note || "Open-Meteo Elevation") + ", " + date,
        elevation_m: baked.elevation_m,
        slope_pct: baked.slope_pct,
        bin: baked.slope_bin
      };
    }
    if (field === "rain" && baked.rain_mm != null) {
      return {
        status: "cached",
        source: "Cached from Open-Meteo Archive (" + baked.rain_year + "), " + date,
        rain_mm: baked.rain_mm,
        year: baked.rain_year,
        bin: baked.rain_bin
      };
    }
    if (field === "soil" && baked.soil && baked.soil.bin != null) {
      return Object.assign({}, baked.soil, { status: "cached" });
    }
    if (field === "water" && baked.water && baked.water.bin != null) {
      return Object.assign({}, baked.water, { status: "cached" });
    }
    return part;
  }

  async function loadPoint(lat, lon, opt) {
    opt = opt || {};
    const baked = opt.baked || null;
    /* Slope, rain, soil and water start together. Presets fall back to the dated cache after 8 s.
       Other points have a 10 s budget, then leave a hole — never invent a bin. */
    const budget = opt.budget != null ? opt.budget : (baked ? 8000 : 10000);
    const tasks = {
      slope: fetchSlope(lat, lon),
      rain: fetchRain(lat, lon),
      soil: fetchSoil(lat, lon),
      water: fetchWater(lat, lon)
    };
    const out = { lat, lon, slope: null, rain: null, soil: null, water: null };
    function usable(part) {
      return part && part.bin != null && (part.status === "ok" || part.status === "baked" || part.status === "cached");
    }
    await Promise.all(Object.keys(tasks).map(async (k) => {
      try {
        out[k] = await (budget != null ? withBudget(tasks[k], budget) : tasks[k]);
      } catch (e) {
        out[k] = { status: "error", reason: (e && e.message) || String(e) };
      }
      if (!usable(out[k]) && baked) {
        const b = applyBaked(out[k], baked, k);
        if (usable(b)) out[k] = b;
      }
    }));
    return out;
  }

  global.PlotPass = global.PlotPass || {};
  global.PlotPass.data = {
    SLOPE_BINS, RAIN_BINS, WATER_BINS, PRESETS,
    slopeBin, rainBin, waterBin,
    fetchSlope, fetchRain, fetchSoil, fetchWater, loadPoint
  };
})(window);
