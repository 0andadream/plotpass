/* Shared Leaflet streets basemap. Carto Voyager is the default so road names
   are readable; OpenStreetMap is offered as an alternate. Tiles are off-chain. */
(function (global) {
  const ATTR_STREETS =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a> · streets basemap, off-chain';
  const ATTR_OSM =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · tiles are off-chain';

  function streetsLayer() {
    return L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
      maxZoom: 20,
      subdomains: "abcd",
      attribution: ATTR_STREETS
    });
  }

  function osmLayer() {
    return L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: ATTR_OSM
    });
  }

  /* Add Streets (default) + OSM, and any slope overlay, with a layer control. */
  function add(map, opts) {
    opts = opts || {};
    const streets = streetsLayer();
    const osm = osmLayer();
    streets.addTo(map);
    const bases = { Streets: streets, OpenStreetMap: osm };
    const overlays = {};
    if (opts.overlay) {
      overlays[opts.overlayName || "Slope overlay"] = opts.overlay;
    }
    L.control.layers(bases, overlays, {
      collapsed: opts.collapsed !== false,
      position: opts.position || "topright"
    }).addTo(map);
    return { streets: streets, osm: osm };
  }

  global.PlotPass = global.PlotPass || {};
  global.PlotPass.basemap = { streetsLayer: streetsLayer, osmLayer: osmLayer, add: add };
})(window);
