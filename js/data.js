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

  async function getJson(url, timeout, opts) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout || 12000);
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
    const data = await getJson(url, 12000);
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
    const data = await getJson(url, 20000);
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

  function soilFromFeature(data) {
    const layers = (data && data.properties && data.properties.layers) || [];
    const out = {};
    layers.forEach((ly) => {
      const v = ly.depths && ly.depths[0] && ly.depths[0].values && ly.depths[0].values.mean;
      const f = (ly.unit_measure && ly.unit_measure.d_factor) || 10;
      out[ly.name] = v == null ? null : v / f;
    });
    if (out.sand == null && out.silt == null && out.clay == null) {
      return { status: "missing", reason: "SoilGrids returned no mean at this point.", raw: out };
    }
    const bin = textureBin(out.sand, out.silt, out.clay);
    if (bin == null) return { status: "missing", reason: "Could not classify texture.", raw: out };
    const label = "sand " + (out.sand != null ? out.sand.toFixed(0) : "—") +
      "% · silt " + (out.silt != null ? out.silt.toFixed(0) : "—") +
      "% · clay " + (out.clay != null ? out.clay.toFixed(0) : "—") + "%";
    return { status: "ok", source: "SoilGrids 0–5 cm", bin, label, raw: out };
  }

  async function fetchSoilWms(lat, lon) {
    const props = ["sand", "silt", "clay"];
    const raw = {};
    for (const prop of props) {
      const d = 0.002;
      const bbox = (lon - d) + "," + (lat - d) + "," + (lon + d) + "," + (lat + d);
      const url = "https://maps.isric.org/mapserv?map=/map/" + prop + ".map&SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&LAYERS=" + prop + "&QUERY_LAYERS=" + prop +
        "&STYLES=&SRS=EPSG:4326&BBOX=" + bbox + "&WIDTH=101&HEIGHT=101&X=50&Y=50&INFO_FORMAT=application/json";
      const data = await getJson(url, 12000);
      let v = null;
      const feats = (data && data.features) || [];
      if (feats[0] && feats[0].properties) {
        const pr = feats[0].properties;
        v = pr[prop] ?? pr.GRAY_INDEX ?? pr.value ?? pr[prop + "_0-5cm_mean"] ?? null;
      }
      raw[prop] = v;
    }
    const bin = textureBin(raw.sand, raw.silt, raw.clay);
    if (bin == null) return { status: "missing", reason: "ISRIC WMS fallback also returned no texture.", raw };
    const label = "sand " + (raw.sand != null ? Number(raw.sand).toFixed(0) : "—") +
      "% · silt " + (raw.silt != null ? Number(raw.silt).toFixed(0) : "—") +
      "% · clay " + (raw.clay != null ? Number(raw.clay).toFixed(0) : "—") + "%";
    return { status: "ok", source: "ISRIC WMS GetFeatureInfo (SoilGrids fallback)", bin, label, raw };
  }

  async function fetchSoil(lat, lon) {
    const url = "https://rest.isric.org/soilgrids/v2.0/properties/query?lon=" + lon +
      "&lat=" + lat + "&property=clay&property=sand&property=silt&depth=0-5cm&value=mean";
    let rest = null;
    try {
      const data = await getJson(url, 15000);
      rest = soilFromFeature(data);
      if (rest.status === "ok") return rest;
    } catch (e) {
      rest = { status: "error", reason: (e && e.message) || String(e) };
    }
    try {
      return await fetchSoilWms(lat, lon);
    } catch (e) {
      if (rest && rest.status === "missing") return rest;
      if (rest && rest.status === "error") {
        return { status: "error", reason: tidyError(rest.reason) + " (WMS fallback: " + tidyError(e) + ")" };
      }
      throw e;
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

  const OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.osm.ch/api/interpreter"
  ];

  async function fetchWater(lat, lon) {
    const radius = 5000;
    const around = "(around:" + radius + "," + lat + "," + lon + ")";
    const q = "[out:json][timeout:20];(" +
      "way[\"waterway\"~\"^(river|stream|canal|drain|ditch)$\"]" + around + ";" +
      "way[\"natural\"~\"^(water|bay|coastline)$\"]" + around + ";" +
      "way[\"landuse\"~\"^(reservoir|basin)$\"]" + around + ";" +
      "relation[\"natural\"~\"^(water|bay)$\"]" + around + ";" +
      ");out geom 80;";
    let last;
    for (const base of OVERPASS) {
      try {
        const url = base + "?data=" + encodeURIComponent(q);
        const data = await getJson(url, 22000);
        const els = data.elements || [];
        let min = Infinity;
        els.forEach((el) => {
          const geom = el.geometry || [];
          geom.forEach((p) => {
            const d = haversineM(lat, lon, p.lat, p.lon);
            if (d < min) min = d;
          });
        });
        if (!isFinite(min)) {
          return { status: "missing", reason: "No OSM water tagged within 2 km. That is not treated as far from water.", empty: true, source: "OpenStreetMap Overpass" };
        }
        const m = Math.round(min);
        return { status: "ok", source: "OpenStreetMap Overpass", distance_m: m, bin: waterBin(m), label: m < 1000 ? m + " m" : (m / 1000).toFixed(2) + " km" };
      } catch (e) {
        last = e;
      }
    }
    throw last || new Error("Overpass failed");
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

  function withBudget(promise, ms) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("request timed out")), ms);
      promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
    });
  }

  async function loadPoint(lat, lon, opt) {
    opt = opt || {};
    const baked = opt.baked || null;
    /* Soil and water try several endpoints. If a preset has a cached measurement,
       do not wait out every fallback before using it — 8 s is enough for a live hit. */
    /* Presets fall back to the dated cache after 8 s. Other points give live sources 15 s, then leave a hole — never invent a bin. */
    const budget = opt.budget != null ? opt.budget : (baked ? 8000 : 15000);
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
