(function () {
  "use strict";
  var C = PX.cal, D = PX.logic.date, $ = PX.$, fa = PX.fa, last = null, saved = [];
  function compute() {
    var s = C.read($("start").value), n = PX.en($("n").value).trim();
    if (!s || !n) return null;
    if (s.error) return { error: s.error };
    if (!/^\d{1,4}$/.test(n) || !+n) return { error: "تعداد را عدد صحیح بزرگ‌تر از صفر بنویس (تا ۹۹۹۹)." };
    n = +n;
    var mode = $("mode").value, unit = $("unit").value, back = $("dir").value === "before";
    var ex = C.extra($("extra").value), o = { thu: $("thu").checked, hol: true, lunar: $("lunar").checked, adj: +$("adj").value, extra: ex.map };
    var c = s.c, end, skipped = [], notes = [], step = back ? -1 : 1, num = c.num, i;
    if (mode === "work") {
      if (unit !== "d") return { error: "برای «روز کاری» واحد باید روز باشد." };
      for (i = 0; i < n;) { num += step; var x = C.byNum(num), why = C.off(x, o); if (why) skipped.push([C.long(x), why]); else i++; }
      end = C.byNum(num);
    } else {
      if (unit === "d") num = c.num + step * n;
      else if (mode === "law") num = c.num + step * n * (unit === "m" ? 30 : 7);
      else if (unit === "w") num = c.num + step * n * 7;
      else {
        var t = c.j.jm - 1 + step * n, jy = c.j.jy + Math.floor(t / 12), jm = ((t % 12) + 12) % 12 + 1;
        num = D.convert({ type: "j", y: jy, m: jm, d: Math.min(c.j.jd, D.jLen(jy, jm)) }).num;
      }
      if (mode === "law") {
        num += step; // روز ابلاغ و روز اقدام جزء مهلت نیست
        notes.push("روز شروع (ابلاغ) و روز اقدام جزء مهلت حساب نشده‌اند.");
        if (unit === "m") notes.push("هر ماه ۳۰ روز حساب شده است.");
      }
      if (mode === "law" || $("roll").checked) {
        var guard = 0, y = C.byNum(num), w;
        while ((w = C.off(y, o)) && guard++ < 60) { skipped.push([C.long(y), w]); num += step; y = C.byNum(num); }
        if (guard) notes.push("روز آخر تعطیل بود و به " + (back ? "روز کاری قبل" : "اولین روز کاری بعد") + " رفت.");
      }
      end = C.byNum(num);
    }
    return { start: c, end: end, skipped: skipped, notes: notes, bad: ex.bad, n: n };
  }
  function render() {
    var box = $("out"); box.textContent = ""; last = null;
    var r = compute();
    if (!r) return;
    if (r.error) return box.appendChild(C.err(r.error));
    last = r;
    var t = C.today().num, rem = r.end.num - t, why = C.off(r.end, { thu: $("thu").checked, hol: true, lunar: $("lunar").checked, adj: +$("adj").value, extra: C.extra($("extra").value).map });
    box.appendChild(C.big(C.long(r.end), C.fg(r.end) + " · " + (rem === 0 ? "امروز است" : rem > 0 ? fa(rem) + " روز دیگر" : fa(-rem) + " روز گذشته")));
    r.notes.forEach(function (m) { box.appendChild(PX.el("p", { "class": "muted", text: m })); });
    if (why) box.appendChild(C.err("توجه: این روز تعطیل است (" + why + ")."));
    if (r.skipped.length) { var det = PX.el("details", {}, [PX.el("summary", { text: "روزهایی که حساب نشده‌اند (" + fa(r.skipped.length) + ")" }), C.table(["تاریخ", "دلیل"], r.skipped)]); box.appendChild(det); }
    if (r.bad.length) box.appendChild(C.err("این خط‌ها تاریخ معتبر نداشتند: " + r.bad.join("، ")));
  }
  function list() {
    var box = $("saved"); box.textContent = "";
    if (!saved.length) return;
    box.appendChild(C.table(["عنوان", "مهلت", "تاریخ میلادی"], saved.map(function (e) { var c = C.byNum(e.num); return [e.title, C.long(c), C.fg(c)]; })));
  }
  PX.watch(["start", "n", "unit", "mode", "dir", "thu", "roll", "lunar", "adj", "extra"], render, 150);
  C.on("tod", function () { $("start").value = C.fj(C.today()); render(); });
  C.on("add", function () {
    if (!last) return PX.msg("اول یک مهلت معتبر حساب کن.", "err");
    saved.push({ title: $("title").value.trim() || "مهلت " + fa(saved.length + 1), num: last.end.num });
    saved.sort(function (a, b) { return a.num - b.num; }); list(); PX.msg("به فهرست اضافه شد ✓", "ok");
  });
  C.on("ics", function () {
    var ev = saved.length ? saved : last ? [{ title: $("title").value.trim() || "مهلت", num: last.end.num }] : null;
    if (!ev) return PX.msg("اول یک مهلت حساب کن.", "err");
    PX.download("deadlines.ics", C.ics(ev, +PX.en($("alarm").value) || 0), "text/calendar");
  });
  C.on("cp", function () {
    var t = saved.length ? saved.map(function (e) { return e.title + ": " + C.long(C.byNum(e.num)); }).join("\n") : last ? C.long(last.end) + " (" + C.fg(last.end) + ")" : "";
    t ? PX.copy(t) : PX.msg("اول یک مهلت حساب کن.", "err");
  });
  C.on("clr", function () { saved = []; list(); });
  $("start").value = C.fj(C.today()); render();
})();
