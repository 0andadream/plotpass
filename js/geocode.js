/* Place search: Open-Meteo geocoding first, Nominatim if that is empty or fails.
   Nominatim is rate-limited to ~1 req/s. Browsers cannot set User-Agent; the
   page Referer identifies this app. Paste "lat, lng" is parsed locally. */
(function (global) {
  const OM = "https://geocoding-api.open-meteo.com/v1/search";
  const NOM = "https://nominatim.openstreetmap.org/search";
  let lastNominatim = 0;
  let active = 0;

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function tidyError(e) {
    const msg = (e && e.message) || String(e || "request failed");
    if ((e && e.name === "AbortError") || /abort/i.test(msg)) return "request timed out";
    return msg;
  }

  async function getJson(url, timeout, opts) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout || 10000);
    try {
      const res = await fetch(url, Object.assign({ signal: ctrl.signal }, opts || {}));
      if (!res.ok) throw new Error("HTTP " + res.status);
      const text = await res.text();
      try { return JSON.parse(text); }
      catch (err) { throw new Error("service returned a non-JSON error page"); }
    } catch (e) {
      throw new Error(tidyError(e));
    } finally {
      clearTimeout(t);
    }
  }

  function parseLatLng(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;
    const m = s.match(
      /^\s*(-?\d+(?:\.\d+)?)\s*°?\s*([NSns])?\s*[,;\s]+(-?\d+(?:\.\d+)?)\s*°?\s*([EWew])?\s*$/
    );
    if (!m) return null;
    let lat = parseFloat(m[1]);
    let lon = parseFloat(m[3]);
    const hemiA = m[2] ? m[2].toUpperCase() : "";
    const hemiB = m[4] ? m[4].toUpperCase() : "";
    if (hemiA === "S") lat = -Math.abs(lat);
    if (hemiA === "N") lat = Math.abs(lat);
    if (hemiB === "W") lon = -Math.abs(lon);
    if (hemiB === "E") lon = Math.abs(lon);
    if (hemiA === "E" || hemiA === "W" || hemiB === "N" || hemiB === "S") return null;
    if (!isFinite(lat) || !isFinite(lon)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    const label = Math.abs(lat).toFixed(5) + "°" + (lat >= 0 ? "N" : "S") +
      ", " + Math.abs(lon).toFixed(5) + "°" + (lon >= 0 ? "E" : "W");
    return { lat, lon, name: "Coordinates", label: label, source: "coordinates" };
  }

  function formatOm(r) {
    const parts = [r.name, r.admin1, r.country].filter(Boolean);
    return {
      lat: r.latitude,
      lon: r.longitude,
      name: r.name,
      label: parts.join(", "),
      source: "Open-Meteo"
    };
  }

  function formatNom(r) {
    return {
      lat: parseFloat(r.lat),
      lon: parseFloat(r.lon),
      name: r.name || (r.display_name || "").split(",")[0],
      label: r.display_name || r.name,
      source: "OpenStreetMap Nominatim"
    };
  }


  function escapeRe(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  /* Prefer a result whose name actually matches the query, so "Rocinha" does not
     lose to an unrelated first hit from the geocoder. */
  function rankResults(query, results) {
    const n = String(query || "").trim().toLowerCase();
    if (!n || !results || results.length < 2) return results || [];
    const word = new RegExp("(^|\\W)" + escapeRe(n) + "(\\W|$)", "i");
    function score(r) {
      const name = String(r.name || "").toLowerCase();
      const label = String(r.label || "").toLowerCase();
      if (name === n) return 0;
      if (name.startsWith(n)) return 1;
      if (word.test(name)) return 2;
      if (label.startsWith(n) || word.test(label)) return 3;
      return 5;
    }
    return results.slice().sort((a, b) => score(a) - score(b));
  }

  async function searchOpenMeteo(name, count) {
    const url = OM + "?name=" + encodeURIComponent(name) +
      "&count=" + (count || 6) + "&language=en&format=json";
    const data = await getJson(url, 8000);
    return (data.results || []).map(formatOm);
  }

  async function searchNominatim(name, count) {
    const wait = 1100 - (Date.now() - lastNominatim);
    if (wait > 0) await sleep(wait);
    lastNominatim = Date.now();
    const url = NOM + "?q=" + encodeURIComponent(name) +
      "&format=jsonv2&limit=" + (count || 5) + "&addressdetails=0";
    const data = await getJson(url, 10000, { headers: { Accept: "application/json" } });
    return Array.isArray(data) ? data.map(formatNom) : [];
  }

  /* Autocomplete: Open-Meteo only, so we do not hammer Nominatim on every keystroke. */
  async function suggest(query) {
    const parsed = parseLatLng(query);
    if (parsed) return { ok: true, results: [parsed], kind: "coords" };
    const q = String(query || "").trim();
    if (q.length < 2) return { ok: true, results: [] };
    try {
      const results = rankResults(q, await searchOpenMeteo(q, 6));
      return { ok: true, results: results };
    } catch (e) {
      return { ok: false, results: [], reason: "Could not fetch suggestions: " + tidyError(e) };
    }
  }

  /* Submit: coordinates, then Open-Meteo, then Nominatim if needed. */
  async function geocode(query) {
    const parsed = parseLatLng(query);
    if (parsed) return { ok: true, results: [parsed], kind: "coords" };
    const q = String(query || "").trim();
    if (!q) return { ok: false, results: [], reason: "Enter a place name, an address, or latitude, longitude." };
    let omErr = null;
    let results = [];
    try {
      results = await searchOpenMeteo(q, 6);
    } catch (e) {
      omErr = tidyError(e);
    }
    if (!results.length) {
      try {
        results = await searchNominatim(q, 5);
      } catch (e) {
        const nomErr = tidyError(e);
        if (omErr) {
          return {
            ok: false,
            results: [],
            reason: "Geocoding failed. Open-Meteo: " + omErr + ". Nominatim: " + nomErr + "."
          };
        }
        return { ok: false, results: [], reason: "Nominatim lookup failed: " + nomErr };
      }
    }
    if (!results.length) {
      return {
        ok: false,
        results: [],
        reason: "No place matched “" + q + "”. Try a city name, a fuller address, or paste latitude, longitude."
      };
    }
    return { ok: true, results: rankResults(q, results) };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function bindSearch(opts) {
    const input = opts.input;
    const list = opts.list;
    const status = opts.status;
    const onSelect = opts.onSelect;
    if (!input) return;
    let items = [];
    let idx = -1;
    let debounceT = 0;
    let token = 0;

    function setStatus(msg, kind) {
      if (!status) return;
      status.hidden = !msg;
      status.className = "place-search-status" + (kind ? " " + kind : "");
      status.textContent = msg || "";
    }

    function closeList() {
      if (list) {
        list.hidden = true;
        list.innerHTML = "";
      }
      input.setAttribute("aria-expanded", "false");
      idx = -1;
    }

    function highlight() {
      if (!list) return;
      Array.from(list.children).forEach((li, i) => {
        li.classList.toggle("is-on", i === idx);
        if (i === idx) li.setAttribute("aria-selected", "true");
        else li.removeAttribute("aria-selected");
      });
    }

    function render(results) {
      items = results || [];
      if (!list) return;
      if (!items.length) {
        closeList();
        return;
      }
      list.innerHTML = items.map((r, i) =>
        '<li role="option" data-i="' + i + '">' +
          escapeHtml(r.label) +
          (r.source && r.source !== "coordinates" ? '<span>' + escapeHtml(r.source) + "</span>" : "") +
        "</li>"
      ).join("");
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      idx = 0;
      highlight();
    }

    function choose(r) {
      if (!r) return;
      input.value = r.label;
      closeList();
      setStatus("");
      if (onSelect) onSelect(r);
    }

    async function typeahead() {
      const q = input.value;
      if (parseLatLng(q)) {
        const parsed = parseLatLng(q);
        render([parsed]);
        setStatus("");
        return;
      }
      if (q.trim().length < 2) {
        closeList();
        setStatus("");
        return;
      }
      const my = ++token;
      const res = await suggest(q);
      if (my !== token) return;
      if (!res.ok) {
        closeList();
        setStatus(res.reason, "err");
        return;
      }
      render(res.results);
      if (!res.results.length) setStatus("");
    }

    async function submit() {
      const q = input.value;
      setStatus("Looking up that place…");
      closeList();
      const my = ++token;
      const res = await geocode(q);
      if (my !== token) return;
      if (!res.ok) {
        setStatus(res.reason, "err");
        return;
      }
      if (res.results.length === 1) {
        choose(res.results[0]);
        return;
      }
      render(res.results);
      setStatus("Select a match, or refine the search.", "ok");
    }

    input.addEventListener("input", () => {
      clearTimeout(debounceT);
      debounceT = setTimeout(typeahead, 280);
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        if (list && !list.hidden && items.length) {
          e.preventDefault();
          idx = (idx + 1) % items.length;
          highlight();
        }
      } else if (e.key === "ArrowUp") {
        if (list && !list.hidden && items.length) {
          e.preventDefault();
          idx = (idx - 1 + items.length) % items.length;
          highlight();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (list && !list.hidden && idx >= 0 && items[idx]) choose(items[idx]);
        else submit();
      } else if (e.key === "Escape") {
        closeList();
      }
    });
    if (list) {
      list.addEventListener("mousedown", (e) => {
        const li = e.target.closest("[data-i]");
        if (!li) return;
        e.preventDefault();
        choose(items[+li.dataset.i]);
      });
    }
    if (opts.button) opts.button.addEventListener("click", (e) => {
      e.preventDefault();
      submit();
    });
    input.form && input.form.addEventListener("submit", (e) => {
      e.preventDefault();
      submit();
    });

    return { submit, setStatus, choose, geocode, suggest };
  }

  global.PlotPass = global.PlotPass || {};
  global.PlotPass.geocode = { parseLatLng, suggest, geocode, bindSearch };
})(window);
