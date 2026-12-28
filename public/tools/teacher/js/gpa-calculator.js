/* معدل وزنی و تبدیل نمره‌ی ۲۰ به ۴. */
(function () {
  "use strict";
  function num(v) { var s = PX.en(String(v)).replace(/[٫\/]/g, ".").trim(); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null; }
  // steps: کف نمره برای ۴، ۳، ۲، ۱
  function step(g, steps) { for (var i = 0; i < 4; i++) if (g >= steps[i]) return 4 - i; return 0; }
  function compute(rows, steps) {
    var units = 0, sum = 0, lin = 0, stp = 0, passed = 0, bad = [];
    rows.forEach(function (r, i) {
      if (!String(r.grade).trim()) return;
      var g = num(r.grade), u = String(r.units).trim() ? num(r.units) : 1;
      if (g === null || g > 20 || u === null || !(u > 0)) { bad.push(i + 1); return; }
      units += u; sum += g * u; lin += g / 5 * u; stp += step(g, steps) * u; if (g >= 10) passed += u;
    });
    return { units: units, avg: units ? sum / units : null, linear: units ? lin / units : null, stepped: units ? stp / units : null, passed: passed, bad: bad };
  }
  // معدل کل با سابقه‌ی قبلی، و معدلی که در واحدهای باقی‌مانده لازم است
  function total(prevAvg, prevUnits, avg, units) { var u = prevUnits + units; return u ? { units: u, avg: (prevAvg * prevUnits + (avg || 0) * units) / u } : null; }
  function need(target, cum, remaining) { return (target * (cum.units + remaining) - cum.avg * cum.units) / remaining; }
  var PROBATION = { ba: 12, ma: 14 };
  PX.logic.gpa = { compute: compute, num: num, step: step, total: total, need: need };

  if (typeof document === "undefined" || !PX.$("rows")) return;
  var $ = PX.$, rows = TX.load("gpa") || [];
  function fmt(x) { return x === null ? "—" : PX.fa((Math.floor(x * 100 + 1e-9) / 100).toFixed(2)).replace(".", "٫"); }
  function go() {
    TX.save("gpa", rows);
    var steps = ["s4", "s3", "s2", "s1"].map(function (id) { return num($(id).value); });
    if (steps.some(function (x) { return x === null || x > 20; }) || !(steps[0] > steps[1] && steps[1] > steps[2] && steps[2] > steps[3])) return PX.msg("مرزهای جدول پله‌ای باید نزولی و بین ۰ تا ۲۰ باشند.", "err");
    var r = compute(rows, steps);
    PX.msg(r.bad.length ? "سطر " + r.bad.map(PX.fa).join("، ") + " نمره یا واحد نامعتبر دارد." : "", "err");
    $("big").textContent = r.avg === null ? "" : "معدل: " + fmt(r.avg);
    extra(r);
    PX.stats("stat", [["واحد", PX.fa(r.units)], ["واحد قبول‌شده", PX.fa(r.passed)], ["از ۴ (خطی)", fmt(r.linear)], ["از ۴ (پله‌ای)", fmt(r.stepped)]]);
  }
  function extra(r) {
    var out = [], level = $("level").value, limit = PROBATION[level];
    if (limit && r.avg !== null) out.push(r.avg < limit ? "⚠ معدل این نیم‌سال زیر " + PX.fa(limit) + " است (مشروطی)." : "معدل این نیم‌سال بالاتر از مرز مشروطی (" + PX.fa(limit) + ") است.");
    var pa = num($("pavg").value), pu = num($("punits").value);
    var cum = pa !== null && pu > 0 && pa <= 20 ? total(pa, pu, r.avg, r.units) : r.avg !== null ? { units: r.units, avg: r.avg } : null;
    if (pa !== null && pu > 0 && cum) out.push("معدل کل: " + fmt(cum.avg) + " با " + PX.fa(cum.units) + " واحد.");
    var t = num($("target").value), rem = num($("remain").value);
    if (t !== null && t <= 20 && rem > 0 && cum) {
      var x = need(t, cum, rem);
      out.push(x > 20 ? "با " + PX.fa(rem) + " واحد باقی‌مانده رسیدن به معدل " + fmt(t) + " ممکن نیست (معدل لازم بیش از ۲۰ است)." : x <= 0 ? "معدل هدف از همین حالا تضمین است." : "برای معدل کل " + fmt(t) + " باید در " + PX.fa(rem) + " واحد بعدی معدل دست‌کم " + fmt(Math.ceil(x * 100 - 1e-9) / 100) + " بگیری.");
    }
    var box = $("extra"); box.textContent = ""; out.forEach(function (line) { box.appendChild(PX.el("p", { text: line })); });
  }
  function draw() {
    var box = $("rows"); box.textContent = "";
    rows.forEach(function (row, i) {
      function field(k, label, cls) { var f = TX.input(row[k], label, cls, function (v) { row[k] = v; go(); }); if (cls) f.setAttribute("inputmode", "decimal"); return f; }
      box.appendChild(PX.el("div", { "class": "lrow" }, [field("name", "نام درس", ""), field("grade", "نمره از ۲۰", "num"), field("units", "واحد", "num"), TX.btn("✕", "حذف درس", function () { rows.splice(i, 1); draw(); go(); })]));
    });
  }
  function blank() { return { name: "", grade: "", units: "" }; }
  $("add").onclick = function () { rows.push(blank()); draw(); go(); };
  $("smp").onclick = function () { rows = [["ریاضی", "17.5", "3"], ["فیزیک", "15", "3"], ["ادبیات", "19", "2"], ["زبان", "12.5", "2"]].map(function (x) { return { name: x[0], grade: x[1], units: x[2] }; }); draw(); go(); };
  $("clr").onclick = function () { rows = [blank(), blank(), blank()]; draw(); go(); };
  if (!rows.length) rows = [blank(), blank(), blank()];
  TX.persist("gpa-steps", ["s4", "s3", "s2", "s1"]);
  TX.persist("gpa-extra", ["level", "pavg", "punits", "target", "remain"]);
  PX.watch(["s4", "s3", "s2", "s1", "level", "pavg", "punits", "target", "remain"], go, 150);
  $("level").addEventListener("change", go);
  draw(); go();
})();
