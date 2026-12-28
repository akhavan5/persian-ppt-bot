/* برنامه‌ریز نگارش: فاصله‌ی امروز تا دفاع (منهای زمان بازبینی) به نسبت وزن فصل‌ها بین هفته‌ها تقسیم می‌شود. */
(function () {
  "use strict";
  var DEF = [["پیشنهاده و گردآوری منابع", 10], ["فصل ۱: کلیات پژوهش", 10], ["فصل ۲: ادبیات و پیشینه", 25], ["فصل ۳: روش پژوهش", 15], ["فصل ۴: یافته‌ها", 25], ["فصل ۵: نتیجه‌گیری", 10], ["فهرست‌ها، منابع و قالب‌بندی", 5]];
  // start, defense: شماره‌ی روز؛ buffer: روزهای بازبینی پیش از دفاع؛ items: [[نام، وزن]]
  function plan(start, defense, buffer, items) {
    var list = items.filter(function (x) { return x[1] > 0; });
    if (!list.length) return { error: "دست‌کم یک فصل با وزن بیشتر از صفر لازم است." };
    if (defense <= start) return { error: "تاریخ دفاع باید بعد از تاریخ شروع باشد." };
    var days = defense - start - buffer;
    if (days < list.length) return { error: "زمان کافی نیست؛ روزهای بازبینی را کم کن یا تاریخ دفاع را عقب‌تر بگذار." };
    if (days > 1500) return { error: "فاصله‌ی شروع تا دفاع بیش از چهار سال است؛ تاریخ‌ها را بررسی کن." };
    var total = list.reduce(function (a, x) { return a + x[1]; }, 0), acc = 0, prev = 0;
    var spans = list.map(function (x, i) {
      acc += x[1];
      var end = Math.min(days - (list.length - 1 - i), Math.max(prev + 1, Math.round(acc / total * days)));
      var s = { name: x[0] || "بخش بی‌نام", from: start + prev, to: start + end - 1 }; prev = end; return s;
    });
    var weeks = [];
    for (var d = 0, n = 1; d < days; d += 7, n++) {
      var a = start + d, b = start + Math.min(days, d + 7) - 1;
      weeks.push({ n: n, from: a, to: b, tasks: spans.filter(function (s) { return s.from <= b && s.to >= a; }).map(function (s) { return s.name + (s.to <= b ? " (پایان)" : ""); }) });
    }
    return { spans: spans, weeks: weeks, days: days };
  }
  // رویدادهای تمام‌روز؛ ev: [{name, from, to}] با شماره‌ی روز. هر خط حداکثر ۷۵ بایت (RFC 5545)
  function ics(ev, stamp) {
    var day = function (d) { return new Date(d * 864e5).toISOString().slice(0, 10).replace(/-/g, ""); };
    var fold = function (line) {
      var out = "", n = 0;
      Array.from(line).forEach(function (c) { var b = new TextEncoder().encode(c).length; if (n + b > 75) { out += "\r\n "; n = 1; } out += c; n += b; });
      return out;
    };
    var o = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//pptsaz.ir//thesis-planner//FA", "CALSCALE:GREGORIAN"];
    ev.forEach(function (e, i) {
      o.push("BEGIN:VEVENT", "UID:thesis-" + e.from + "-" + i + "@pptsaz.ir", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + day(e.from), "DTEND;VALUE=DATE:" + day(e.to + 1), "SUMMARY:" + e.name.replace(/[\\;,]/g, "\\$&"),
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:reminder", "TRIGGER:-P1D", "END:VALARM", "END:VEVENT");
    });
    return o.concat("END:VCALENDAR").map(fold).join("\r\n") + "\r\n";
  }
  PX.logic.planner = { plan: plan, ics: ics };

  if (typeof document === "undefined" || !PX.$("start")) return;
  var $ = PX.$, items = TX.load("planner-items") || DEF.map(function (x) { return x.slice(); }), rows = [], events = [];
  function go() {
    TX.save("planner-items", items);
    rows = []; events = []; $("chapters").textContent = ""; $("weeks").textContent = ""; $("stat").textContent = "";
    var s = TX.parseJ($("start").value), e = TX.parseJ($("defense").value);
    if (s == null || e == null) return PX.msg("تاریخ‌ها را شمسی و به شکل ۱۴۰۶/۰۳/۳۱ بنویس.", "err");
    var buf = Math.max(0, Math.floor(TX.num($("buffer").value, 0))), p = plan(s, e, buf, items);
    if (p.error) return PX.msg(p.error, "err");
    PX.msg("");
    PX.stats("stat", [["روز تا دفاع", PX.fa(e - s)], ["روز نگارش", PX.fa(p.days)], ["هفته‌ی نگارش", PX.fa(p.weeks.length)]]);
    var ch = p.spans.map(function (x) { return [x.name, TX.fmtDay(x.from), TX.fmtDay(x.to), PX.fa(x.to - x.from + 1)]; });
    var wk = p.weeks.map(function (w) { return ["هفته " + PX.fa(w.n), TX.fmtDay(w.from), TX.fmtDay(w.to), w.tasks.join("، ")]; });
    if (buf) wk.push(["بازبینی", TX.fmtDay(e - buf), TX.fmtDay(e - 1), "بازبینی استاد، اصلاحات و آماده‌سازی اسلاید دفاع"]);
    events = p.spans.map(function (x) { return { name: "پایان‌نامه: " + x.name, from: x.from, to: x.to }; });
    events.push({ name: "جلسه‌ی دفاع", from: e, to: e });
    wk.push(["دفاع", TX.fmtDay(e), TX.fmtDay(e), "جلسه‌ی دفاع"]);
    TX.table("chapters", ["بخش", "شروع", "پایان", "روز"], ch);
    TX.table("weeks", ["هفته", "از", "تا", "کار هفته"], wk);
    rows = [["هفته", "از", "تا", "کار هفته"]].concat(wk);
  }
  var ed = TX.pairs("items", items, "وزن", go);
  $("add").onclick = ed.add;
  $("reset").onclick = function () { ed.set(DEF); };
  if (!$("start").value) $("start").value = TX.fmtDay(TX.today());
  if (!$("defense").value) $("defense").value = TX.fmtDay(TX.today() + 180);
  TX.persist("planner", ["start", "defense", "buffer"]);
  PX.watch(["start", "defense", "buffer"], go, 150);
  $("cp").onclick = function () { rows.length ? PX.copy(rows.map(function (r) { return r.join("\t"); }).join("\n")) : PX.msg("ابتدا برنامه را کامل کن.", "err"); };
  $("dl").onclick = function () { if (!rows.length) return PX.msg("ابتدا برنامه را کامل کن.", "err"); PX.download("thesis-plan.csv", TX.csv(rows), "text/csv", true); };
  $("ics").onclick = function () {
    if (!events.length) return PX.msg("ابتدا برنامه را کامل کن.", "err");
    PX.download("thesis-plan.ics", PX.logic.planner.ics(events, new Date().toISOString().replace(/[-:]|\.\d+/g, "")), "text/calendar");
  };
  go();
})();
