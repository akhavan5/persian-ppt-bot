(function () {
  "use strict";
  var C = PX.cal, D = PX.logic.date, $ = PX.$, fa = PX.fa, last = "", rows = [];
  // تولد بعدی در تقویم شمسی؛ متولد ۳۰ اسفند در سال غیرکبیسه ۲۹ اسفند
  function nextBirthday(b, at) {
    for (var y = at.j.jy; y <= at.j.jy + 1; y++) {
      var c = D.convert({ type: "j", y: y, m: b.j.jm, d: Math.min(b.j.jd, D.jLen(y, b.j.jm)) });
      if (c.num >= at.num) return c;
    }
  }
  function atDate() { var r = C.read($("at").value); return r || { c: C.today() }; }
  function render() {
    var box = $("out"); box.textContent = ""; last = "";
    var b = C.read($("birth").value), t = atDate();
    if (!b) return;
    if (b.error || t.error) return box.appendChild(C.err(b.error || t.error));
    b = b.c; t = t.c;
    if (b.num > t.num) return box.appendChild(C.err("تاریخ تولد بعد از تاریخ محاسبه است."));
    var d = D.between(b, t), nx = nextBirthday(b, t), left = nx.num - t.num, h = C.hijri(b.num, +$("adj").value), ht = C.hijri(t.num, +$("adj").value);
    var lunar = ht.y - h.y - (ht.m < h.m || (ht.m === h.m && ht.d < h.d) ? 1 : 0);
    last = "سن در " + C.long(t) + ": " + C.ymd(d);
    box.appendChild(C.big(C.ymd(d), "در تاریخ " + C.long(t)));
    box.appendChild(C.kv([["روزهای زندگی", fa(PX.sep(d.days)) + " روز"], ["ماه کامل", fa(d.years * 12 + d.months)], ["هفته", fa(PX.sep(Math.floor(d.days / 7)))],
      ["سن قمری", fa(lunar) + " سال تمام"], ["تولد بعدی", left === 0 ? "همین روز! " + fa(d.years) + " سالگی 🎉" : C.long(nx) + " (" + fa(left) + " روز دیگر، " + fa(nx.j.jy - b.j.jy) + " سالگی)"],
      ["روز تولد", C.WD[b.wd]], ["تولد میلادی", C.fg(b) + " · " + C.glong(b)], ["تولد قمری", C.fh(h) + " (تقریبی)"],
      b.j.jm === 12 && b.j.jd === 30 && ["۳۰ اسفند", "در سال‌های غیرکبیسه، تولد ۲۹ اسفند در نظر گرفته شده است."]]));
  }
  function group() {
    var t = atDate(), body = $("gout"); body.textContent = ""; rows = [];
    if (t.error) return body.appendChild(C.err(t.error));
    t = t.c;
    PX.lines($("list").value).forEach(function (l) {
      if (!l.trim()) return;
      var m = PX.en(l).match(/\d{2,4}\s*[\/\-.]\s*\d{1,2}\s*[\/\-.]\s*\d{1,4}/), r = m && C.read(m[0]);
      var name = l.replace(/[\d۰-۹٠-٩]{1,4}\s*[\/\-.]\s*[\d۰-۹٠-٩]{1,2}\s*[\/\-.]\s*[\d۰-۹٠-٩]{1,4}/, "").replace(/[,،\t]+/g, " ").trim();
      if (!r || r.error || r.c.num > t.num) return rows.push([name || l.trim(), "⚠ تاریخ نامعتبر", "", ""]);
      var d = D.between(r.c, t);
      rows.push([name, C.fj(r.c), fa(d.years) + " سال و " + fa(d.months) + " ماه و " + fa(d.rest) + " روز", fa(d.years)]);
    });
    if (rows.length) body.appendChild(C.table(["نام", "تاریخ تولد", "سن", "سال تمام"], rows));
  }
  PX.watch(["birth", "at", "adj"], render, 150);
  PX.watch(["list", "at"], group, 200);
  function setAt(c) { $("at").value = C.fj(c); render(); group(); }
  C.on("tod", function () { setAt(C.today()); });
  C.on("mehr", function () { setAt(D.convert({ type: "j", y: C.today().j.jy, m: 7, d: 1 })); });
  C.on("shah", function () { setAt(D.convert({ type: "j", y: C.today().j.jy, m: 6, d: 31 })); });
  C.on("cp", function () { last ? PX.copy(last) : PX.msg("اول تاریخ تولد را بنویس.", "err"); });
  C.on("gcsv", function () { rows.length ? PX.download("ages.csv", C.csv([["نام", "تاریخ تولد", "سن", "سال تمام"]].concat(rows)), "text/csv", true) : PX.msg("اول فهرست را بچسبان.", "err"); });
  $("at").value = C.fj(C.today());
})();
