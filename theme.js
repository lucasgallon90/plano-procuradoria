/* Tema do Prumo: preferência no aparelho, aplicada antes da primeira pintura. */
(function () {
  var KEY = "pp1108.v1.theme";
  var mql = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function pref() {
    try {
      var v = localStorage.getItem(KEY);
      return v === "light" || v === "dark" || v === "system" ? v : "system";
    } catch (e) {
      return "system";
    }
  }

  function resolved(p) {
    return p === "light" || p === "dark" ? p : mql && mql.matches ? "dark" : "light";
  }

  function apply() {
    var r = resolved(pref());
    var root = document.documentElement;
    root.setAttribute("data-theme", r);
    root.style.colorScheme = r;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", r === "dark" ? "#0b1220" : "#f5f7fa");
  }

  function set(p) {
    try { localStorage.setItem(KEY, p); } catch (e) {}
    apply();
  }

  window.PrumoTheme = { pref: pref, set: set, apply: apply, resolved: resolved };
  apply();
  if (mql) {
    var on = mql.addEventListener ? "addEventListener" : "addListener";
    mql[on]("change", function () { if (pref() === "system") apply(); });
  }
})();
