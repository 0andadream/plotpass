(function () {
  if (!window.PlotPass || !PlotPass.geocode) return;
  const input = document.getElementById("hero-q");
  const list = document.getElementById("hero-suggest");
  const status = document.getElementById("hero-search-status");
  const button = document.getElementById("hero-go");
  if (!input) return;

  function go(r) {
    const url = "check.html?lat=" + encodeURIComponent(r.lat.toFixed(5)) +
      "&lon=" + encodeURIComponent(r.lon.toFixed(5)) +
      "&place=" + encodeURIComponent(r.label) +
      "&disturbed=0";
    location.href = url;
  }

  PlotPass.geocode.bindSearch({
    input: input,
    list: list,
    status: status,
    button: button,
    onSelect: go
  });
})();
