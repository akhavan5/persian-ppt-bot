/* جدول حضور و غیاب: ستون‌ها از روزهای کلاس در یک ماه شمسی یا شماره‌ی جلسه. */
(function () {
  "use strict";
  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  // days: روزهای هفته به شیوه‌ی JS (یکشنبه=۰ … شنبه=۶)
  function dates(jy, jm, days) {
    var out = [];
    for (var d = 1; d <= PX.logic.date.jLen(jy, jm); d++) {
      var g = PX.logic.date.j2g(jy, jm, d);
      if (days.indexOf(new Date(Date.UTC(g[0], g[1] - 1, g[2])).getUTCDay()) >= 0) out.push(d);
    }
    return out;
  }
  // تعطیلات رسمی ۱۴۰۵ («ماه/روز»). مناسبت‌های قمری ممکن است با رؤیت ماه یک روز جابه‌جا شوند. هر سال باید به‌روز شود.
  var HOLIDAYS = { 1405: ["1/1", "1/2", "1/3", "1/4", "1/12", "1/13", "1/25", "3/6", "3/14", "3/15", "4/3", "4/4", "5/13", "5/21", "5/22", "5/30", "6/8", "8/22", "10/2", "10/16", "11/4", "11/22", "12/9", "12/19", "12/20", "12/29"] };
  // «۱۰/۲۵» ← «10/25»
  function parseDays(text) { return PX.lines(text).map(function (l) { var m = /(\d{1,2})\s*[\/\-]\s*(\d{1,2})/.exec(PX.en(l)); return m ? +m[1] + "/" + +m[2] : ""; }).filter(Boolean); }
  // فهرست [سال، ماه] از ماه آغاز تا ماه پایان؛ اگر پایان کوچک‌تر باشد به سال بعد می‌رود
  function span(y, from, to) { var out = [], m = from; for (;;) { out.push([y, m]); if (m === to) return out; m = m === 12 ? (y++, 1) : m + 1; } }
  PX.logic.attendance = { dates: dates, parseDays: parseDays, span: span, HOLIDAYS: HOLIDAYS };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, data = [];
  var DAY = [["d6", 6], ["d0", 0], ["d1", 1], ["d2", 2], ["d3", 3], ["d4", 4]];
  function sheet(names, cols, sub, note) {
    var title = [$("title").value.trim() || "دفتر حضور و غیاب", sub].filter(Boolean).join(" — ");
    return { title: title, note: note, head: ["ردیف", "نام و نام خانوادگی"].concat(cols, ["غیبت"]), rows: names.map(function (x, i) { return [PX.fa(i + 1), x].concat(cols.map(function () { return ""; }), [""]); }) };
  }
  function go() {
    var names = TE.names($("src").value), month = $("kind").value === "month";
    $("monthbox").hidden = !month; $("countbox").hidden = month;
    var view = $("view"); view.textContent = ""; data = []; view.hidden = true;
    var blank = !names.length;
    if (blank) names = new Array(30).fill("");
    if (names.length > 150) return PX.msg("حداکثر ۱۵۰ نام.", "err");
    var warn = blank ? ["فهرست خالی است؛ جدول ۳۰ سطریِ سفید ساخته شد."] : [];
    if (month) {
      var y = Math.floor(TX.num($("year").value, 0));
      if (!(y >= 1300 && y <= 1600)) return PX.msg("سال شمسی را درست وارد کن.", "err");
      var days = DAY.filter(function (d) { return $(d[0]).checked; }).map(function (d) { return d[1]; });
      if (!days.length) return PX.msg("روزهای تشکیل کلاس را انتخاب کن.", "err");
      var extra = parseDays($("extra").value), skip = $("skip").checked, unknown = [];
      span(y, +$("month").value, +$("month2").value).forEach(function (p) {
        var official = skip ? HOLIDAYS[p[0]] || [] : [], removed = [];
        if (skip && !HOLIDAYS[p[0]] && unknown.indexOf(p[0]) < 0) unknown.push(p[0]);
        var cols = dates(p[0], p[1], days).filter(function (d) {
          var k = p[1] + "/" + d, off = official.indexOf(k) >= 0 || extra.indexOf(k) >= 0;
          if (off) removed.push(PX.fa(d)); return !off;
        }).map(function (d) { return PX.fa(d); });
        if (cols.length) data.push(sheet(names, cols, MONTHS[p[1] - 1] + " " + PX.fa(p[0]), removed.length ? "تعطیل و حذف‌شده: " + removed.join("، ") + " " + MONTHS[p[1] - 1] : ""));
      });
      if (unknown.length) warn.push("تعطیلات رسمی سال " + unknown.map(PX.fa).join("، ") + " در ابزار نیست؛ در «تعطیلی‌های دیگر» بنویس.");
    } else {
      var n = Math.floor(TX.num($("count").value, 0));
      if (!(n >= 1 && n <= 31)) return PX.msg("تعداد جلسه باید ۱ تا ۳۱ باشد.", "err");
      var cols = []; for (var i = 1; i <= n; i++) cols.push(PX.fa(i));
      data.push(sheet(names, cols, "", ""));
    }
    if (!data.length) return PX.msg("در این بازه روز کلاسی نمانده است.", "err");
    PX.msg(warn.join(" "), "ok");
    var tr = function (cells, tag) { return PX.el("tr", {}, cells.map(function (c, i) { return PX.el(tag, i === 1 && tag === "td" ? { "class": "nm", text: c } : { text: c || "\u00a0" }); })); };
    view.hidden = false;
    data.forEach(function (d) {
      view.appendChild(PX.el("div", { "class": "sheet" }, [PX.el("h3", { text: d.title }), PX.el("table", {}, [PX.el("thead", {}, [tr(d.head, "th")]), PX.el("tbody", {}, d.rows.map(function (r) { return tr(r, "td"); }))])].concat(d.note ? [PX.el("p", { "class": "small", text: d.note })] : [])));
    });
  }
  function has() { if (data.length) return true; PX.msg("جدولی ساخته نشده است.", "err"); return false; }
  $("print").onclick = function () { if (has()) TE.print(Array.prototype.slice.call($("view").children), true); };
  $("docx").onclick = function () {
    if (!has()) return;
    var blocks = [];
    data.forEach(function (d, k) {
      blocks.push({ title: d.title, br: k > 0 }, { head: d.head, rows: d.rows, widths: d.head.map(function (_, i) { return i === 1 ? 5 : i === 0 ? 1.3 : i === d.head.length - 1 ? 1.5 : 1; }) });
      if (d.note) blocks.push({ p: d.note });
    });
    TE.docx("attendance.docx", blocks, true);
  };
  $("csv").onclick = function () {
    if (!has()) return;
    var out = [];
    data.forEach(function (d) { out.push([d.title], d.head); out = out.concat(d.rows, [[]]); });
    PX.download("attendance.csv", TX.csv(out), "text/csv", true);
  };
  var now = new Date(), j = PX.logic.date.g2j(now.getFullYear(), now.getMonth() + 1, now.getDate());
  TE.classes("src");
  TX.persist("attendance", ["src", "title", "kind", "count", "skip", "extra", "d6", "d0", "d1", "d2", "d3", "d4"]);
  $("year").value = PX.fa(j[0]); $("month").value = j[1]; $("month2").value = j[1];
  // با عوض شدن ماه آغاز، ماه پایان هم‌راه آن می‌شود
  $("month").addEventListener("change", function () { $("month2").value = $("month").value; });
  PX.watch(["src", "title", "kind", "year", "month", "month2", "skip", "extra", "count", "d6", "d0", "d1", "d2", "d3", "d4"], go, 250);
  $("smp").onclick = function () { $("src").value = "آرمان احمدی\nبهار رضایی\nپریا محمدی\nحسین کریمی\nزهرا موسوی"; PX.fire($("src")); };
  $("clr").onclick = function () { $("src").value = ""; PX.fire($("src")); };
  go();
})();
