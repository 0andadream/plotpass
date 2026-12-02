/* Shared Leaflet streets basemap. OpenStreetMap is the default (road names
   readable, no API key). Esri World Street Map is an alternate. Carto Voyager
   is no longer the default: unauthenticated Carto tiles now render an
   "API KEY REQUIRED" watermark. Tiles are off-chain. */
(function (global) {
  const ATTR_OSM =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · streets basemap, off-chain';
  const ATTR_ESRI =
    'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, USGS and others · streets basemap, off-chain';

  function streetsLayer() {
    return L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      subdomains: "abc",
      attribution: ATTR_OSM
    });
  }

  function esriLayer() {
    return L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 19,
      attribution: ATTR_ESRI
    });
  }

  /* Add Streets (default OSM) + Esri, and any slope overlay, with a layer control. */
  function add(map, opts) {
    opts = opts || {};
    const streets = streetsLayer();
    const esri = esriLayer();
    streets.addTo(map);
    const bases = { "Streets (OpenStreetMap)": streets, "Streets (Esri)": esri };
    const overlays = {};
    if (opts.overlay) {
      overlays[opts.overlayName || "Slope overlay"] = opts.overlay;
    }
    L.control.layers(bases, overlays, {
      collapsed: opts.collapsed !== false,
      position: opts.position || "topright"
    }).addTo(map);
    return { streets: streets, esri: esri };
  }

  global.PlotPass = global.PlotPass || {};
  global.PlotPass.basemap = { streetsLayer: streetsLayer, esriLayer: esriLayer, add: add };
})(window);
