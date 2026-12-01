(function () {
  const PRESET = { lat: 6.16792, lon: 7.01680, name: "Awka western ridge" };
  /* Geographic bbox of the UTM GLO-30 raster (corners converted from EPSG:32632). */
  const OVERLAY_BOUNDS = [[6.105917718998581, 6.9848124557874565], [6.276943829072102, 7.176497189776814]];
  const BINS = [
    { label: "0–5%", color: "#3F6F5B" },
    { label: "5–10%", color: "#C4A35A" },
    { label: "10–15%", color: "#C45C2C" },
    { label: "above 15%", color: "#8B1E1E" }
  ];

  function boot() {
    const el = document.getElementById("awka-map");
    if (!el || typeof L === "undefined") return;
    const map = L.map(el, { zoomControl: true, attributionControl: true, minZoom: 10, maxZoom: 18 })
      .setView([6.19, 7.07], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · tiles are off-chain'
    }).addTo(map);

    const overlay = L.imageOverlay("../assets/awka-slope-overlay.png", OVERLAY_BOUNDS, {
      opacity: 0.62,
      interactive: false,
      alt: "Copernicus GLO-30 slope, PlotPass bins"
    }).addTo(map);

    const legend = L.control({ position: "bottomleft" });
    legend.onAdd = function () {
      const d = L.DomUtil.create("div", "map-legend");
      d.innerHTML = "<strong>Slope overlay</strong>" +
        BINS.map((b) => "<div><i style=\"background:" + b.color + "\"></i>" + b.label + "</div>").join("") +
        "<div style=\"margin-top:6px;color:#6b6860;max-width:14em\">GLO-30, cached. Click a point to score it live.</div>";
      return d;
    };
    legend.addTo(map);

    const icon = L.divIcon({ className: "pin-dot ridge", iconSize: [16, 16], iconAnchor: [8, 8] });
    const pin = L.marker([PRESET.lat, PRESET.lon], { icon, zIndexOffset: 600, title: PRESET.name }).addTo(map);
    pin.bindTooltip(PRESET.name + " · Check preset", { permanent: true, direction: "right", offset: [10, 0], className: "ridge-flag" });
    pin.on("click", function () {
      location.href = "../check.html?preset=awka";
    });

    map.on("click", function (e) {
      const lat = e.latlng.lat.toFixed(5);
      const lon = e.latlng.lng.toFixed(5);
      location.href = "../check.html?lat=" + lat + "&lon=" + lon + "&disturbed=0";
    });

    /* Keep the overlay toggleable in case it hides a tile read. */
    L.control.layers(null, { "Slope overlay (GLO-30)": overlay }, { collapsed: true }).addTo(map);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
