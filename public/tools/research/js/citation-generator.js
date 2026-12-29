/* مولد ارجاع از فرم: پنج سبک، فهرست چندمنبعی و خروجی Word / BibTeX / RIS. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("type")) return;
  var $ = PX.$, IDS = ["authors", "editors", "title", "container", "publisher", "year", "volume", "issue", "pages", "doi", "url", "accessed"];
  var saved = TX.load("citations") || [];
  function names(id) { return PX.lines($(id).value).map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) { return RF.name(s); }); }
  function record() {
    var r = { type: $("type").value, authors: names("authors"), editors: names("editors") };
    IDS.slice(2).forEach(function (k) { r[k] = $(k).value; });
    return RF.record(r);
  }
  function current() { var r = record(); return r.title ? RF.format(r, $("style").value) : ""; }
  function all() { return RF.bibliography(saved, $("style").value); }
  function go() {
    var c = current();
    RF.show("view", c ? [c] : []);
    $("intext").textContent = c ? RF.inText(record(), $("style").value, saved.length + 1) : "";
    RF.show("saved", all());
    $("count").textContent = PX.fa(saved.length);
  }
  $("getdoi").onclick = function () {
    var doi = RF.doiOf($("doiq").value), btn = this;
    if (!doi) return PX.msg("DOI درست نیست؛ با «10.» شروع می‌شود، مثل 10.1000/xyz123.", "err");
    btn.disabled = true; PX.msg("در حال دریافت…");
    RF.fetchDoi(doi).then(function (r) {
      $("type").value = r.type; PX.fire($("type"));
      var lines = function (l) { return l.map(function (a) { return a.given ? a.family + ", " + a.given : a.family; }).join("\n"); };
      $("authors").value = lines(r.authors); $("editors").value = lines(r.editors); $("url").value = ""; $("accessed").value = "";
      ["title", "container", "publisher", "year", "volume", "issue", "pages", "doi"].forEach(function (k) { $(k).value = r[k]; });
      IDS.forEach(function (k) { PX.fire($(k)); });
      PX.msg("مشخصات پر شد ✓ پیش از استفاده با خود منبع تطبیق بده.", "ok");
    }).catch(function (e) { PX.msg(e.message, "err"); }).then(function () { btn.disabled = false; });
  };
  $("cpin").onclick = function () { $("intext").textContent ? PX.copy($("intext").textContent) : PX.msg("دست‌کم عنوان منبع را بنویس.", "err"); };
  TX.persist("citation-form", ["type", "style"].concat(IDS));
  PX.watch(["type", "style"].concat(IDS), go, 120);
  $("cp").onclick = function () { current() ? RF.copy([current()]) : PX.msg("دست‌کم عنوان منبع را بنویس.", "err"); };
  $("add").onclick = function () {
    if (!current()) return PX.msg("دست‌کم عنوان منبع را بنویس.", "err");
    saved.push(record()); TX.save("citations", saved); go(); PX.msg("به فهرست اضافه شد ✓", "ok");
  };
  $("clr").onclick = function () { IDS.forEach(function (k) { $(k).value = ""; PX.fire($(k)); }); PX.msg(""); };
  function has() { if (saved.length) return true; PX.msg("فهرست خالی است؛ اول «افزودن به فهرست» را بزن.", "err"); return false; }
  $("cpall").onclick = function () { if (has()) RF.copy(all()); };
  $("docx").onclick = function () { if (has()) RF.docx("references.docx", all()); };
  $("bib").onclick = function () { if (has()) PX.download("references.bib", RF.toBib(saved), "application/x-bibtex"); };
  $("ris").onclick = function () { if (has()) PX.download("references.ris", RF.toRis(saved), "application/x-research-info-systems"); };
  $("pop").onclick = function () { saved.pop(); TX.save("citations", saved); go(); };
  $("wipe").onclick = function () { if (saved.length && window.confirm("همه‌ی منابع فهرست پاک شود؟")) { saved = []; TX.save("citations", saved); go(); } };
  go();
})();
