(function () {
  const D = PlotPass.data;
  const Ch = PlotPass.chain;

  const el = (id) => document.getElementById(id);
  const state = {
    lat: D.PRESETS.palisades.lat,
    lon: D.PRESETS.palisades.lon,
    disturbed: true,
    preset: "palisades",
    map: null,
    pin: null,
    last: null,
    placeName: ""
  };

  function fmt(n, d) { return Number(n).toFixed(d); }

  function binLabel(kind, bin) {
    const tables = { slope: D.SLOPE_BINS, rain: D.RAIN_BINS, water: D.WATER_BINS };
    const row = (tables[kind] || []).find((r) => r.bin === bin);
    return row ? row.label : "bin " + bin;
  }

  function setStatus(msg, kind) {
    const s = el("status");
    s.className = "status" + (kind ? " " + kind : "");
    s.textContent = msg || "";
  }

  function meterHTML(name, valueHtml, bin, missing, detail) {
    const miss = missing ? " is-missing" : "";
    const track = missing ? "track" : "track b" + bin;
    return (
      '<div class="meter' + miss + '">' +
        '<div class="meter-label">' + name + '</div>' +
        '<div class="meter-val">' + (missing ? '<span class="missing">data missing</span>' : valueHtml) + '</div>' +
        '<div class="' + track + '"><i></i></div>' +
        (detail ? '<div class="meter-src">' + detail + '</div>' : '') +
      '</div>'
    );
  }

  function sourceRow(label, part) {
    let tag = "fail", text = "failed";
    if (!part) { tag = "fail"; text = "not fetched"; }
    else if (part.status === "ok") { tag = "ok"; text = part.coarse ? "live · coarse" : "live"; }
    else if (part.status === "cached" || part.status === "baked") { tag = "baked"; text = "cached fallback"; }
    else if (part.status === "missing") { tag = "miss"; text = "no value"; }
    else { tag = "fail"; text = part.reason || "error"; }
    return "<li><span>" + label + "</span><span class=\"" + tag + "\">" + text + "</span></li>";
  }

  function missingList(data) {
    const m = [];
    if (!(data.slope && data.slope.bin != null)) m.push("slope");
    if (!(data.rain && data.rain.bin != null)) m.push("rainfall");
    if (!(data.soil && data.soil.bin != null)) m.push("soil");
    if (!(data.water && data.water.bin != null)) m.push("distance to water");
    return m;
  }

  function renderMeters(data) {
    const s = data.slope || { status: "error" };
    const r = data.rain || { status: "error" };
    const t = data.soil || { status: "error" };
    const w = data.water || { status: "error" };
    el("meters").innerHTML =
      meterHTML("Slope", s.bin == null ? "" : fmt(s.slope_pct, 1) + "% · " + binLabel("slope", s.bin), s.bin, s.bin == null, s.source || s.reason) +
      meterHTML("Rain", r.bin == null ? "" : Math.round(r.rain_mm) + " mm / " + (r.year || 2025) + " · " + binLabel("rain", r.bin), r.bin, r.bin == null, r.source || r.reason) +
      meterHTML("Soil", t.bin == null ? "" : (t.label || ("bin " + t.bin)), t.bin, t.bin == null, t.source || t.reason) +
      meterHTML("Water", w.bin == null ? "" : (w.label || binLabel("water", w.bin)), w.bin, w.bin == null, w.source || w.reason);
    el("sources").innerHTML =
      sourceRow("Elevation / slope", s) +
      sourceRow("Rainfall archive", r) +
      sourceRow("Soil", t) +
      sourceRow("Water", w);
  }

  function renderScore(result, data) {
    const card = el("score-card");
    if (!result) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    const pill = el("pill");
    pill.textContent = result.label;
    pill.className = "pill " + result.label.toLowerCase();
    el("place-name").textContent = data.place || "Selected point";
    el("coords").textContent = fmt(Math.abs(data.lat), 4) + "°" + (data.lat >= 0 ? "N" : "S") +
      "  " + fmt(Math.abs(data.lon), 4) + "°" + (data.lon >= 0 ? "E" : "W");
    el("score-num").innerHTML = result.score + " <small>/ 17</small>";
    el("score-class").textContent = "Class " + result.label;
    el("eval-mode").textContent = result.mode === "onchain"
      ? "On-chain eval() on X Layer. Environmental site-risk screening score — not a universal land-safety rating."
      : "Local reference model — mock until a circuit ID is taped out. Environmental site-risk screening score — not a universal land-safety rating.";
    el("input-hex").textContent = result.inputHex || "";
    const ids = (window.PlotPass && PlotPass.hash) ? PlotPass.hash.idsFromCheck(data) : null;
    const plotEl = el("plot-id");
    const hashEl = el("sources-hash");
    const box = el("plot-ids");
    if (ids && plotEl && hashEl) {
      plotEl.textContent = ids.plotId;
      hashEl.textContent = ids.sourcesHash;
      if (box) box.hidden = false;
    }
    const payload = {
      lat: data.lat,
      lon: data.lon,
      place: data.place || "",
      disturbed: state.disturbed,
      slope: data.slope,
      rain: data.rain,
      soil: data.soil,
      water: data.water,
      plotId: ids ? ids.plotId : "",
      sourcesHash: ids ? ids.sourcesHash : "",
      sourcesJson: ids ? ids.sourcesJson : "",
      circuitVersion: ids ? ids.circuitVersion : "",
      latE6: ids ? ids.latE6 : null,
      lngE6: ids ? ids.lngE6 : null,
      score: result.score,
      klass: result.klass,
      label: result.label,
      mode: result.mode,
      inputHex: result.inputHex,
      reason: result.reason || "",
      when: new Date().toISOString()
    };
    el("open-cert").href = "certificate.html?d=" + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))));
    if (window.PlotPass && PlotPass.escrow) {
      PlotPass.escrow.setContext({
        packedHex: result.inputHex,
        score: result.score,
        klass: result.klass,
        label: result.label,
        place: data.place || "Selected point",
        plotId: ids ? ids.plotId : "",
        sourcesHash: ids ? ids.sourcesHash : "",
        sourcesJson: ids ? ids.sourcesJson : "",
        circuitVersion: ids ? ids.circuitVersion : "plotpass-score.v1",
        latE6: ids ? ids.latE6 : 0,
        lngE6: ids ? ids.lngE6 : 0,
        lat: data.lat,
        lon: data.lon
      });
    }
  }

  function setCoords(lat, lon, moveMap) {
    state.lat = +(+lat).toFixed(5);
    state.lon = +(+lon).toFixed(5);
    el("lat").value = fmt(state.lat, 5);
    el("lon").value = fmt(state.lon, 5);
    if (state.pin) state.pin.setLatLng([state.lat, state.lon]);
    if (moveMap && state.map) state.map.setView([state.lat, state.lon], Math.max(state.map.getZoom(), 13));
  }

  async function runCheck() {
    const lat = parseFloat(el("lat").value);
    const lon = parseFloat(el("lon").value);
    if (!isFinite(lat) || !isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      setStatus("Enter a valid latitude and longitude.", "err");
      return;
    }
    setCoords(lat, lon, true);
    state.disturbed = el("disturbed").checked;
    const preset = state.preset && D.PRESETS[state.preset];
    const baked = (preset && Math.abs(preset.lat - lat) < 1e-4 && Math.abs(preset.lon - lon) < 1e-4) ? preset.baked : null;
    el("btn-score").disabled = true;
    setStatus("Fetching elevation, rainfall, soil and water…");
    el("score-card").hidden = true;
    let data;
    try {
      data = await D.loadPoint(lat, lon, { baked });
    } catch (e) {
      setStatus("Could not load data: " + ((e && e.message) || e), "err");
      el("btn-score").disabled = false;
      return;
    }
    data.place = (preset && baked ? preset.name : "") || state.placeName || "";
    state.last = data;
    renderMeters(data);
    const miss = missingList(data);
    if (miss.length) {
      setStatus("Cannot score: " + miss.join(", ") + " missing. A missing source is never invented as a quiet low value.", "warn");
      renderScore(null);
      el("btn-score").disabled = false;
      return;
    }
    const result = await Ch.score({
      slope: data.slope.bin,
      rain: data.rain.bin,
      soil: data.soil.bin,
      water: data.water.bin,
      disturbed: state.disturbed
    });
    renderScore(result, data);
    const cached = ["slope", "rain", "soil", "water"].filter((k) => data[k] && (data[k].status === "cached" || data[k].status === "baked"));
    let msg = "Environmental site-risk screening score " + result.score + " · " + result.label + " · " + (result.mode === "onchain" ? "on-chain eval()" : "local reference model") + ".";
    if (cached.length) {
      const pretty = cached.length === 1 ? cached[0]
        : cached.slice(0, -1).join(", ") + " and " + cached[cached.length - 1];
      msg += " " + pretty[0].toUpperCase() + pretty.slice(1) + " used cached values from a named source, 1 December 2026.";
    }
    setStatus(msg);
    el("btn-score").disabled = false;
  }

  function pickPreset(id) {
    const p = D.PRESETS[id];
    if (!p) return;
    state.preset = id;
    state.placeName = p.name || "";
    state.disturbed = !!p.disturbed;
    el("disturbed").checked = state.disturbed;
    document.querySelectorAll("[data-preset]").forEach((b) => b.classList.toggle("is-on", b.dataset.preset === id));
    setCoords(p.lat, p.lon, false);
    if (state.map) state.map.setView([p.lat, p.lon], p.zoom || 14);
    if (state.pin) state.pin.setLatLng([p.lat, p.lon]);
    runCheck();
  }

  function initMap() {
    const pal = D.PRESETS.palisades;
    const map = L.map("map", { zoomControl: true, attributionControl: true }).setView([pal.lat, pal.lon], 15);
    if (window.PlotPass && PlotPass.basemap) PlotPass.basemap.add(map);
    else L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors · streets basemap, off-chain" }).addTo(map);
    const icon = L.divIcon({ className: "pin-dot", iconSize: [16, 16], iconAnchor: [8, 8] });
    const pin = L.marker([pal.lat, pal.lon], { icon, draggable: true }).addTo(map);
    pin.on("dragend", () => {
      const ll = pin.getLatLng();
      state.preset = null;
      state.placeName = "";
      document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("is-on"));
      setCoords(ll.lat, ll.lng, false);
    });
    map.on("click", (e) => {
      state.preset = null;
      state.placeName = "";
      document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("is-on"));
      setCoords(e.latlng.lat, e.latlng.lng, false);
    });
    state.map = map;
    state.pin = pin;
  }

  function boot() {
    initMap();
    el("btn-score").addEventListener("click", runCheck);
    el("lat").addEventListener("change", () => { state.preset = null; });
    el("lon").addEventListener("change", () => { state.preset = null; });
    document.querySelectorAll("[data-preset]").forEach((b) => {
      b.addEventListener("click", () => pickPreset(b.dataset.preset));
    });
    if (PlotPass.escrow) PlotPass.escrow.bind();
    const params = new URLSearchParams(location.search);
    const qLat = parseFloat(params.get("lat"));
    const qLon = parseFloat(params.get("lon"));
    const qPreset = params.get("preset");
    const qDist = params.get("disturbed");
    if (qDist === "0" || qDist === "false") {
      state.disturbed = false;
      el("disturbed").checked = false;
    } else if (qDist === "1" || qDist === "true") {
      state.disturbed = true;
      el("disturbed").checked = true;
    }
    function applySearch(r) {
      state.preset = null;
      state.placeName = r.label || r.name || "";
      /* Search is not the Palisades burn-scar preset. Leave the flag off unless the URL set it. */
      if (qDist !== "1" && qDist !== "true") {
        state.disturbed = false;
        el("disturbed").checked = false;
      }
      document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("is-on"));
      const qInput = el("check-q");
      if (qInput) qInput.value = state.placeName;
      setCoords(r.lat, r.lon, false);
      if (state.map) state.map.setView([r.lat, r.lon], Math.max(state.map.getZoom(), 13));
      runCheck();
    }

    if (PlotPass.geocode) {
      PlotPass.geocode.bindSearch({
        input: el("check-q"),
        list: el("check-suggest"),
        status: el("check-search-status"),
        button: el("check-go"),
        onSelect: applySearch
      });
    }

    const qPlace = params.get("place");
    const qText = params.get("q");
    if (isFinite(qLat) && isFinite(qLon) && qLat >= -90 && qLat <= 90 && qLon >= -180 && qLon <= 180) {
      applySearch({ lat: qLat, lon: qLon, label: qPlace || "", name: qPlace || "" });
    } else if (qText && PlotPass.geocode) {
      state.preset = null;
      document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("is-on"));
      const qInput = el("check-q");
      if (qInput) qInput.value = qText;
      setStatus("Looking up “" + qText + "”…");
      PlotPass.geocode.geocode(qText).then((res) => {
        if (!res.ok || !res.results.length) {
          setStatus((res && res.reason) || "No place matched that search.", "err");
          const st = el("check-search-status");
          if (st) { st.hidden = false; st.className = "place-search-status err"; st.textContent = (res && res.reason) || "No place matched."; }
          return;
        }
        applySearch(res.results[0]);
        if (res.results.length > 1) {
          const st = el("check-search-status");
          if (st) {
            st.hidden = false;
            st.className = "place-search-status";
            st.textContent = "Showing the first of " + res.results.length + " matches. Refine the search if this is the wrong place.";
          }
        }
      }).catch((e) => setStatus("Geocoding failed: " + ((e && e.message) || e), "err"));
    } else if (qPreset && D.PRESETS[qPreset]) {
      pickPreset(qPreset);
    } else {
      pickPreset("palisades");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
