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
  PX.logic.groups = { split: split };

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
    PX.msg(""); groups = split(names, $("mode").value, k); draw();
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
  TX.persist("groups", ["src", "mode", "k", "title", "leader"]);
  $("smp").onclick = function () { $("src").value = "آرمان\nبهار\nپریا\nترانه\nحسین\nرضا\nزهرا\nسارا\nعلی\nکیان\nمبینا\nنیما\nیاسمن"; PX.fire($("src")); go(); };
  $("clr").onclick = function () { $("src").value = ""; PX.fire($("src")); groups = []; draw(); PX.msg(""); };
})();
