/* گروه‌بندی تصادفی دانش‌آموزان؛ اختلاف اندازه‌ی گروه‌ها حداکثر یک نفر. */
(function () {
  "use strict";
  // mode: "count" تعداد گروه، "size" حداکثر نفر در هر گروه
  function split(names, mode, k, rand) {
    var n = mode === "count" ? Math.min(k, names.length) : Math.ceil(names.length / k), groups = [];
    for (var i = 0; i < n; i++) groups.push([]);
    TE.shuffle(names, rand).forEach(function (x, i) { groups[i % n].push(x); });
    return groups;
  }
  // spread: نام‌هایی که باید بین گروه‌ها پخش شوند؛ apart: دسته‌هایی که نباید هم‌گروه باشند
  function smart(names, mode, k, spread, apart, rand) {
    var n = mode === "count" ? Math.min(k, names.length) : Math.ceil(names.length / k);
    var best = null, bad = Infinity;
    for (var t = 0; t < 2000 && bad; t++) {
      var strong = TE.shuffle(names.filter(function (x) { return spread.indexOf(x) >= 0; }), rand);
      var rest = TE.shuffle(names.filter(function (x) { return spread.indexOf(x) < 0; }), rand), groups = [];
      for (var i = 0; i < n; i++) groups.push([]);
      strong.concat(rest).forEach(function (x, i) { groups[i % n].push(x); });
      var v = 0;
      apart.forEach(function (set) { groups.forEach(function (g) { var c = g.filter(function (x) { return set.indexOf(x) >= 0; }).length; if (c > 1) v += c - 1; }); });
      if (v < bad) { bad = v; best = groups; }
    }
    return { groups: best, clashes: bad };
  }
  PX.logic.groups = { split: split, smart: smart };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, groups = [];
  function draw() {
    var view = $("view"); view.textContent = ""; view.hidden = !groups.length;
    if (!groups.length) return;
    var title = $("title").value.trim(), leader = $("leader").checked;
    if (title) view.appendChild(PX.el("h3", { text: title }));
    view.appendChild(PX.el("div", { "class": "groups" }, groups.map(function (g, i) {
      return PX.el("section", {}, [PX.el("h4", { text: "گروه " + PX.fa(i + 1) }), PX.el("ol", {}, g.map(function (x, j) { return PX.el("li", { text: x + (leader && !j ? " ⭐ سرگروه" : "") }); }))]);
    })));
  }
  function go() {
    var names = TE.names($("src").value), k = Math.floor(TX.num($("k").value, 0));
    if (names.length < 2) { groups = []; draw(); return PX.msg("دست‌کم دو نام (هر خط یک نام) وارد کن.", "err"); }
    if (!(k >= 1)) return PX.msg("تعداد را درست وارد کن.", "err");
    var apart = PX.lines($("apart").value).map(function (l) { return l.split(/\s*[-–—،,|\t]\s*/).map(function (x) { return x.trim(); }).filter(Boolean); }).filter(function (s) { return s.length > 1; });
    var spread = TE.names($("spread").value), unknown = spread.concat.apply(spread, apart).filter(function (x) { return names.indexOf(x) < 0; });
    var r = smart(names, $("mode").value, k, spread, apart); groups = r.groups; draw();
    var warn = [];
    if (r.clashes) warn.push("همه‌ی قیدهای «هم‌گروه نباشند» با این تعداد گروه شدنی نیست؛ تعداد گروه را بیشتر کن.");
    if (unknown.length) warn.push("در فهرست نیست: " + unknown.join("، "));
    PX.msg(warn.join(" "), "err");
  }
  function asText() { return groups.map(function (g, i) { return "گروه " + PX.fa(i + 1) + ": " + g.join("، "); }).join("\n"); }
  function has() { if (groups.length) return true; PX.msg("اول «گروه‌بندی کن» را بزن.", "err"); return false; }
  $("run").onclick = go;
  $("cp").onclick = function () { if (has()) PX.copy(asText()); };
  $("print").onclick = function () { if (has()) TE.print([$("view")]); };
  $("docx").onclick = function () {
    if (!has()) return;
    var max = Math.max.apply(null, groups.map(function (g) { return g.length; })), rows = [];
    for (var i = 0; i < max; i++) rows.push([PX.fa(i + 1)].concat(groups.map(function (g) { return g[i] || ""; })));
    TE.docx("groups.docx", [{ title: $("title").value.trim() || "گروه‌بندی کلاس" }, { head: ["ردیف"].concat(groups.map(function (_, i) { return "گروه " + PX.fa(i + 1); })), rows: rows, widths: [0.4].concat(groups.map(function () { return 1; })) }], groups.length > 4);
  };
  TE.classes("src");
  TX.persist("groups", ["src", "mode", "k", "title", "leader", "apart", "spread"]);
  $("smp").onclick = function () { $("src").value = "آرمان\nبهار\nپریا\nترانه\nحسین\nرضا\nزهرا\nسارا\nعلی\nکیان\nمبینا\nنیما\nیاسمن"; PX.fire($("src")); go(); };
  $("clr").onclick = function () { $("src").value = ""; PX.fire($("src")); groups = []; draw(); PX.msg(""); };
})();
