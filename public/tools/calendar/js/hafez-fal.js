(function () {
  "use strict";
  var C = PX.cal, $ = PX.$, fa = PX.fa, H = window.HAFEZ, cur = -1;
  function norm(s) { return PX.norm(s).replace(/[آأإ]/g, "ا").replace(/[\u200c\s]+/g, ""); }
  function show(i, push) {
    cur = i;
    var box = $("out"); box.textContent = "";
    var poem = PX.el("div", { "class": "ghazal" });
    for (var k = 0; k < H[i].length; k += 2) poem.appendChild(PX.el("div", { "class": "beyt" }, [PX.el("span", { text: H[i][k] }), PX.el("span", { text: H[i][k + 1] || "" })]));
    box.appendChild(PX.el("h3", { text: "غزل شماره‌ی " + fa(i + 1) }));
    box.appendChild(poem);
    box.appendChild(C.btns([
      C.btn("📋 کپی غزل", function () { PX.copy(text(i)); }),
      C.btn("🔗 کپی پیوند این غزل", function () { PX.copy(location.origin + location.pathname + "#g=" + (i + 1), "پیوند کپی شد ✓"); })]));
    if (push) history.replaceState(null, "", "#g=" + (i + 1));
  }
  function text(i) { var o = ["حافظ — غزل " + fa(i + 1), ""]; for (var k = 0; k < H[i].length; k += 2) o.push(H[i][k] + "\n" + (H[i][k + 1] || "") + "\n"); return o.join("\n").trim(); }
  function random() {
    var a = new Uint32Array(1), limit = 4294967296 - (4294967296 % H.length);
    do { crypto.getRandomValues(a); } while (a[0] >= limit);
    return a[0] % H.length;
  }
  C.on("fal", function () { show(random(), true); $("out").scrollIntoView({ behavior: "smooth", block: "start" }); });
  function search() {
    var q = $("q").value.trim(), box = $("found"); box.textContent = "";
    if (!q) return;
    var n = PX.en(q);
    if (/^\d+$/.test(n)) { if (+n >= 1 && +n <= H.length) show(+n - 1, true); else box.appendChild(C.err("شماره‌ی غزل از ۱ تا " + fa(H.length) + " است.")); return; }
    var key = norm(q), hits = [];
    if (key.length < 3) return;
    H.forEach(function (g, i) { var l = g.filter(function (x) { return norm(x).indexOf(key) >= 0; })[0]; if (l) hits.push([i, l]); });
    box.appendChild(PX.el("p", { "class": "muted", text: hits.length ? fa(hits.length) + " غزل پیدا شد" + (hits.length > 30 ? " (۳۰ مورد اول)" : "") : "غزلی با این عبارت پیدا نشد." }));
    hits.slice(0, 30).forEach(function (h) { box.appendChild(C.btn("غزل " + fa(h[0] + 1) + ": " + h[1], function () { show(h[0], true); $("out").scrollIntoView({ behavior: "smooth" }); })); });
  }
  PX.watch(["q"], search, 300);
  function fromHash() { var m = /[#&]g=(\d{1,3})$/.exec(location.hash); if (m && +m[1] >= 1 && +m[1] <= H.length) show(+m[1] - 1); }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();
