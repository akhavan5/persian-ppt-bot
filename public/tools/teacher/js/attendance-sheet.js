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
  PX.logic.attendance = { dates: dates };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, data = null;
  var DAY = [["d6", 6], ["d0", 0], ["d1", 1], ["d2", 2], ["d3", 3], ["d4", 4]];
  function go() {
    var names = TE.names($("src").value), month = $("kind").value === "month";
    $("monthbox").hidden = !month; $("countbox").hidden = month;
    var view = $("view"); view.textContent = ""; data = null; view.hidden = true;
    var cols, sub = "";
    if (month) {
      var y = Math.floor(TX.num($("year").value, 0)), m = +$("month").value;
      if (!(y >= 1300 && y <= 1600)) return PX.msg("سال شمسی را درست وارد کن.", "err");
      var days = DAY.filter(function (d) { return $(d[0]).checked; }).map(function (d) { return d[1]; });
      cols = dates(y, m, days).map(function (d) { return PX.fa(d); });
      sub = MONTHS[m - 1] + " " + PX.fa(y);
    } else {
      var n = Math.floor(TX.num($("count").value, 0));
      if (!(n >= 1 && n <= 31)) return PX.msg("تعداد جلسه باید ۱ تا ۳۱ باشد.", "err");
      cols = []; for (var i = 1; i <= n; i++) cols.push(PX.fa(i));
    }
    if (!cols.length) return PX.msg("روزهای تشکیل کلاس را انتخاب کن.", "err");
    var blank = !names.length;
    if (blank) names = new Array(30).fill("");
    if (names.length > 150) return PX.msg("حداکثر ۱۵۰ نام.", "err");
    PX.msg(blank ? "فهرست خالی است؛ جدول ۳۰ سطریِ سفید ساخته شد." : "", "ok");
    var title = [$("title").value.trim() || "دفتر حضور و غیاب", sub].filter(Boolean).join(" — ");
    data = { title: title, head: ["ردیف", "نام و نام خانوادگی"].concat(cols, ["غیبت"]), rows: names.map(function (x, i) { return [PX.fa(i + 1), x].concat(cols.map(function () { return ""; }), [""]); }) };
    var tr = function (cells, tag) { return PX.el("tr", {}, cells.map(function (c, i) { return PX.el(tag, i === 1 && tag === "td" ? { "class": "nm", text: c } : { text: c || "\u00a0" }); })); };
    view.hidden = false;
    view.append(PX.el("h3", { text: data.title }), PX.el("table", {}, [PX.el("thead", {}, [tr(data.head, "th")]), PX.el("tbody", {}, data.rows.map(function (r) { return tr(r, "td"); }))]));
  }
  function has() { if (data) return true; PX.msg("جدولی ساخته نشده است.", "err"); return false; }
  $("print").onclick = function () { if (has()) TE.print([$("view")], true); };
  $("docx").onclick = function () { if (has()) TE.docx("attendance.docx", [{ title: data.title }, { head: data.head, rows: data.rows, widths: data.head.map(function (_, i) { return i === 1 ? 5 : i === 0 ? 1.3 : i === data.head.length - 1 ? 1.5 : 1; }) }], true); };
  $("csv").onclick = function () { if (has()) PX.download("attendance.csv", TX.csv([data.head].concat(data.rows)), "text/csv", true); };
  var now = new Date(), j = PX.logic.date.g2j(now.getFullYear(), now.getMonth() + 1, now.getDate());
  TX.persist("attendance", ["src", "title", "kind", "count", "d6", "d0", "d1", "d2", "d3", "d4"]);
  $("year").value = PX.fa(j[0]); $("month").value = j[1];
  PX.watch(["src", "title", "kind", "year", "month", "count", "d6", "d0", "d1", "d2", "d3", "d4"], go, 250);
  $("smp").onclick = function () { $("src").value = "آرمان احمدی\nبهار رضایی\nپریا محمدی\nحسین کریمی\nزهرا موسوی"; PX.fire($("src")); };
  $("clr").onclick = function () { $("src").value = ""; PX.fire($("src")); };
  go();
})();
