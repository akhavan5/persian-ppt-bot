(function () {
  "use strict";
  var C = PX.cal, D = PX.logic.date, $ = PX.$, fa = PX.fa, last = "", out = [];
  function one(text, cal, adj) {
    var p;
    if (cal === "h") {
      var n = (PX.en(text).match(/\d+/g) || []).map(Number);
      if (n.length !== 3) return { error: "تاریخ قمری را به شکل سال/ماه/روز بنویس؛ مثل ۱۴۴۸/۰۱/۱۰." };
      if (n[0] < 100) n.reverse();
      if (n[0] < 1300 || n[0] > 1600 || n[1] < 1 || n[1] > 12 || n[2] < 1 || n[2] > 30) return { error: "سال قمری ۱۳۰۰ تا ۱۶۰۰، ماه ۱ تا ۱۲ و روز ۱ تا ۳۰." };
      var c = C.fromHijri(n[0], n[1], n[2], adj);
      return c ? { c: c } : { error: "این روز در این ماه قمری وجود ندارد (ماه ۲۹ روزه است) یا خارج از بازه است." };
    }
    p = D.parse(text, cal === "j" ? "j2g" : "g2j");
    if (p.error) return p;
    try { return { c: D.convert(p) }; } catch (e) { return { error: "تاریخ خارج از بازه‌ی تقویم است." }; }
  }
  function render() {
    var box = $("out"); box.textContent = ""; last = "";
    var v = $("val").value.trim(), adj = +$("adj").value;
    if (!v) return;
    var r = one(v, $("cal").value, adj);
    if (r.error) return box.appendChild(C.err(r.error));
    var c = r.c, h = C.hijri(c.num, adj), items = [["شمسی", C.long(c) + " — " + C.fj(c)], ["میلادی", C.glong(c) + " — " + C.fg(c)], ["قمری", C.fh(h) + " — " + fa(h.y + "/" + PX.pad2(h.m) + "/" + PX.pad2(h.d))]];
    var hol = C.holiday(c, { lunar: true, adj: adj });
    last = items.map(function (i) { return i[0] + ": " + i[1]; }).join("\n");
    box.appendChild(C.big(C.WD[c.wd]));
    box.appendChild(C.kv(items.concat([hol ? ["تعطیل رسمی", hol] : c.wd === 5 ? ["تعطیل", "جمعه"] : null])));
  }
  function batch() {
    var box = $("bout"); box.textContent = ""; out = [];
    var adj = +$("adj").value;
    PX.lines($("list").value).forEach(function (l) {
      if (!l.trim()) return;
      var r = one(l.trim(), $("cal").value, adj);
      if (r.error) return out.push([l.trim(), "⚠ نامعتبر", "", ""]);
      var h = C.hijri(r.c.num, adj);
      out.push([l.trim(), C.fj(r.c), C.fg(r.c), fa(h.y + "/" + PX.pad2(h.m) + "/" + PX.pad2(h.d))]);
    });
    if (out.length) box.appendChild(C.table(["ورودی", "شمسی", "میلادی", "قمری"], out));
  }
  function fillToday() {
    var c = C.today(), cal = $("cal").value, h = C.hijri(c.num, +$("adj").value);
    $("val").value = cal === "g" ? C.fg(c) : cal === "h" ? fa(h.y + "/" + PX.pad2(h.m) + "/" + PX.pad2(h.d)) : C.fj(c);
    render();
  }
  PX.watch(["val", "cal", "adj"], render, 120);
  PX.watch(["list", "cal", "adj"], batch, 200);
  C.on("tod", fillToday);
  C.on("cp", function () { last ? PX.copy(last) : PX.msg("اول یک تاریخ بنویس.", "err"); });
  C.on("bcsv", function () { out.length ? PX.download("dates.csv", C.csv([["ورودی", "شمسی", "میلادی", "قمری"]].concat(out)), "text/csv", true) : PX.msg("اول فهرست تاریخ‌ها را بچسبان.", "err"); });
  fillToday();
})();
