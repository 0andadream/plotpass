(function () {
  const PRESET = { lat: 34.045, lon: -118.5325, name: "Pacific Palisades example", zoom: 16 };

  function boot() {
    const el = document.getElementById("palisades-map");
    if (!el || typeof L === "undefined") return;
    const map = L.map(el, { zoomControl: true, attributionControl: true, minZoom: 10, maxZoom: 20 })
      .setView([PRESET.lat, PRESET.lon], PRESET.zoom);
    if (window.PlotPass && PlotPass.basemap) PlotPass.basemap.add(map);
    else L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
      maxZoom: 20,
      attribution: "© OpenStreetMap © CARTO · streets basemap, off-chain"
    }).addTo(map);

    const icon = L.divIcon({ className: "pin-dot", iconSize: [16, 16], iconAnchor: [8, 8] });
    const pin = L.marker([PRESET.lat, PRESET.lon], { icon, zIndexOffset: 600, title: PRESET.name }).addTo(map);
    pin.bindTooltip(PRESET.name, { permanent: true, direction: "right", offset: [10, 0], className: "ridge-flag" });
    pin.on("click", function () {
      location.href = "../check.html?preset=palisades";
    });
    map.on("click", function (e) {
      location.href = "../check.html?lat=" + e.latlng.lat.toFixed(5) + "&lon=" + e.latlng.lng.toFixed(5) + "&disturbed=1";
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
