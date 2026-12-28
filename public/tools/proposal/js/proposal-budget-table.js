/* جدول بودجه‌ی پژوهش با جمع خودکار و درصد پیش‌بینی‌نشده. */
(function () {
  "use strict";
  var CATS = ["نیروی انسانی", "مواد و وسایل", "خدمات و تحلیل", "رفت‌وآمد", "چاپ و تکثیر", "سایر"];
  function num(v) { var n = parseFloat(PX.en(String(v)).replace(/[,٬\s]/g, "").replace("٫", ".")); return isFinite(n) && n > 0 ? n : 0; }
  function total(rows, pct) {
    var by = {}, sum = 0;
    var lines = rows.map(function (r) { var t = Math.round((String(r.qty).trim() === "" ? 1 : num(r.qty)) * num(r.price)); sum += t; by[r.cat] = (by[r.cat] || 0) + t; return t; });
    var extra = Math.round(sum * Math.min(100, num(pct)) / 100);
    return { lines: lines, sum: sum, extra: extra, total: sum + extra, by: by };
  }
  PX.logic.budget = { total: total };

  if (typeof document === "undefined" || !PX.$("items")) return;
  var $ = PX.$, rows = TX.load("budget") || [{ name: "پرسش‌نامه و تکثیر", cat: "چاپ و تکثیر", qty: "۲۰۰", price: "" }, { name: "تحلیل آماری", cat: "خدمات و تحلیل", qty: "۱", price: "" }];
  var COLS = [{ k: "name", label: "شرح هزینه", type: "text", wide: true }, { k: "cat", label: "دسته", type: "select", options: CATS }, { k: "qty", label: "تعداد", type: "num" }, { k: "price", label: "هزینه‌ی واحد", type: "num" }];
  function money(n) { return PX.fa(PX.sep(n, "٬")); }
  function data() {
    var t = total(rows, $("pct").value), cur = $("cur").value;
    var head = ["ردیف", "شرح هزینه", "دسته", "تعداد", "هزینه‌ی واحد (" + cur + ")", "جمع (" + cur + ")"];
    var body = rows.map(function (r, i) { return [PX.fa(i + 1), r.name, r.cat, PX.fa(r.qty === "" ? 1 : r.qty), money(num(r.price)), money(t.lines[i])]; });
    var foot = [["", "جمع هزینه‌ها", "", "", "", money(t.sum)]];
    if (t.extra) foot.push(["", "پیش‌بینی‌نشده (" + PX.fa(PX.en($("pct").value)) + "٪)", "", "", "", money(t.extra)]);
    foot.push(["", "جمع کل", "", "", "", money(t.total)]);
    return { t: t, cur: cur, head: head, rows: body.concat(foot) };
  }
  function summary(t) {
    return { head: ["دسته", "جمع (" + $("cur").value + ")", "سهم"], rows: CATS.filter(function (c) { return t.by[c]; }).map(function (c) { return [c, money(t.by[c]), PX.fa(Math.round(t.by[c] / t.sum * 100)) + "٪"]; }) };
  }
  function go() {
    TX.save("budget", rows);
    var d = data();
    PX.stats("stat", [["جمع هزینه‌ها (" + d.cur + ")", money(d.t.sum)], ["پیش‌بینی‌نشده", money(d.t.extra)], ["جمع کل (" + d.cur + ")", money(d.t.total)]]);
    TX.table("view", d.head, d.rows);
    var s = summary(d.t); TX.table("cats", s.head, s.rows);
  }
  var ed = PR.grid("items", COLS, rows, go);
  $("add").onclick = function () { ed.add(); };
  TX.persist("budget-opt", ["cur", "pct"]);
  PX.watch(["cur", "pct"], go, 80);
  $("docx").onclick = function () { var d = data(); PR.docx("research-budget.docx", [{ title: "برآورد بودجه‌ی پژوهش" }, { table: { head: d.head, rows: d.rows } }, { h: "خلاصه به تفکیک دسته" }, { table: summary(d.t) }]); };
  $("dl").onclick = function () {
    var t = total(rows, $("pct").value);
    // اکسل عدد لاتین بدون جداکننده را عدد می‌شناسد
    var out = [["شرح هزینه", "دسته", "تعداد", "هزینه‌ی واحد", "جمع"]].concat(rows.map(function (r, i) { return [r.name, r.cat, r.qty === "" ? 1 : num(r.qty), num(r.price), t.lines[i]]; }));
    out.push(["جمع هزینه‌ها", "", "", "", t.sum], ["پیش‌بینی‌نشده", "", "", "", t.extra], ["جمع کل", "", "", "", t.total]);
    PX.download("research-budget.csv", TX.csv(out), "text/csv", true);
  };
  go();
})();
