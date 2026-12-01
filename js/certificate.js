(function () {
  const D = PlotPass.data;

  function fmt(n, d) { return Number(n).toFixed(d); }
  function binLabel(kind, bin) {
    const tables = { slope: D.SLOPE_BINS, rain: D.RAIN_BINS, water: D.WATER_BINS };
    const row = (tables[kind] || []).find((r) => r.bin === bin);
    return row ? row.label : "bin " + bin;
  }
  function meter(name, value, bin, missing, detail) {
    const miss = missing ? " is-missing" : "";
    const track = missing ? "track" : "track b" + bin;
    return (
      '<div class="meter' + miss + '">' +
        '<div class="meter-label">' + name + '</div>' +
        '<div class="meter-val">' + (missing ? '<span class="missing">data missing</span>' : value) + '</div>' +
        '<div class="' + track + '"><i></i></div>' +
        (detail ? '<div class="meter-src">' + detail + '</div>' : '') +
      '</div>'
    );
  }

  function load() {
    const params = new URLSearchParams(location.search);
    const raw = params.get("d");
    if (!raw) return;
    let data;
    try {
      data = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(raw)))));
    } catch (e) {
      document.getElementById("place").textContent = "Could not read this certificate.";
      return;
    }
    const s = data.slope || {};
    const r = data.rain || {};
    const t = data.soil || {};
    const w = data.water || {};
    document.getElementById("place").textContent = data.place || "Selected point";
    document.getElementById("coords").textContent =
      fmt(Math.abs(data.lat), 4) + "°" + (data.lat >= 0 ? "N" : "S") +
      "  " + fmt(Math.abs(data.lon), 4) + "°" + (data.lon >= 0 ? "E" : "W") +
      (data.disturbed ? "  ·  disturbed flag on" : "  ·  disturbed flag off");
    const when = data.when ? new Date(data.when) : null;
    document.getElementById("when").textContent = when && !isNaN(when)
      ? "Issued " + when.toLocaleString("en-GB", { timeZone: "Africa/Lagos" }) + " (Africa/Lagos)"
      : "";
    document.getElementById("meters").innerHTML =
      meter("Slope", s.bin == null ? "" : fmt(s.slope_pct, 1) + "% · " + binLabel("slope", s.bin), s.bin, s.bin == null, s.source || s.reason) +
      meter("Rain", r.bin == null ? "" : Math.round(r.rain_mm) + " mm / " + (r.year || "") + " · " + binLabel("rain", r.bin), r.bin, r.bin == null, r.source || r.reason) +
      meter("Soil", t.bin == null ? "" : (t.label || ("bin " + t.bin)), t.bin, t.bin == null, t.source || t.reason) +
      meter("Water", w.bin == null ? "" : (w.label || binLabel("water", w.bin)), w.bin, w.bin == null, w.source || w.reason);
    if (data.score != null) {
      document.getElementById("score-num").innerHTML = data.score + " <small>/ 17</small>";
      document.getElementById("score-class").textContent = "Class " + (data.label || "");
    }
    document.getElementById("input-hex").textContent = data.inputHex || "—";
    document.getElementById("mode-tag").textContent = data.mode === "onchain" ? "On-chain" : "Local mock";
    document.getElementById("eval-note").textContent = data.mode === "onchain"
      ? "Environmental site-risk screening score from a TapeOut eval() on X Layer. Not a universal land-safety rating."
      : "Environmental site-risk screening score from the published JavaScript reference model. Not a universal land-safety rating. No circuit ID has been taped out yet.";
    let ids = null;
    if (data.plotId && data.sourcesHash) {
      ids = {
        plotId: data.plotId,
        sourcesHash: data.sourcesHash,
        sourcesJson: data.sourcesJson || "",
        circuitVersion: data.circuitVersion || "plotpass-score.v1",
        latE6: data.latE6,
        lngE6: data.lngE6
      };
    } else if (window.PlotPass && PlotPass.hash && data.lat != null && data.lon != null) {
      ids = PlotPass.hash.idsFromCheck(data);
    }
    if (ids) {
      const plotEl = document.getElementById("plot-id");
      const hashEl = document.getElementById("sources-hash");
      const verEl = document.getElementById("circuit-version");
      const jsonEl = document.getElementById("sources-json");
      if (plotEl) plotEl.textContent = ids.plotId;
      if (hashEl) hashEl.textContent = ids.sourcesHash;
      if (verEl) verEl.textContent = ids.circuitVersion || "plotpass-score.v1";
      if (jsonEl) jsonEl.textContent = ids.sourcesJson || "";
    }
    document.title = (data.place || "Plot") + " — PlotPass certificate";
    if (window.PlotPass && PlotPass.escrow) {
      PlotPass.escrow.bind();
      if (data.inputHex) {
        PlotPass.escrow.setContext({
          packedHex: data.inputHex,
          score: data.score,
          klass: data.klass,
          label: data.label,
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
  }
  load();
})();
