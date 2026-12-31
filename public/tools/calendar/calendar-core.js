/* هسته‌ی مشترک ابزارهای زمان و تقویم (/tools/calendar/*). تبدیل شمسی و میلادی از persian/js/shamsi-miladi-date-converter.js (PX.logic.date) می‌آید. */
(function () {
  "use strict";
  var C = (PX.cal = {}), D = PX.logic.date, fa = PX.fa;
  C.JM = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  C.HM = ["محرم", "صفر", "ربیع‌الاول", "ربیع‌الثانی", "جمادی‌الاول", "جمادی‌الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذی‌القعده", "ذی‌الحجه"];
  C.GM = ["ژانویه", "فوریه", "مارس", "آوریل", "مه", "ژوئن", "ژوئیه", "اوت", "سپتامبر", "اکتبر", "نوامبر", "دسامبر"];
  C.WD = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];

  /* ---------- روز و تاریخ ---------- */
  C.byNum = function (num) { var g = new Date(num * 864e5 + 432e5); return D.convert({ type: "g", y: g.getUTCFullYear(), m: g.getUTCMonth() + 1, d: g.getUTCDate() }); };
  C.today = function () { var n = new Date(); return D.convert({ type: "g", y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }); };
  C.fj = function (c) { return fa(c.j.jy + "/" + PX.pad2(c.j.jm) + "/" + PX.pad2(c.j.jd)); };
  C.fg = function (c) { return c.g.gy + "-" + PX.pad2(c.g.gm) + "-" + PX.pad2(c.g.gd); };
  C.long = function (c) { return C.WD[c.wd] + " " + fa(c.j.jd) + " " + C.JM[c.j.jm - 1] + " " + fa(c.j.jy); };
  C.glong = function (c) { return fa(c.g.gd) + " " + C.GM[c.g.gm - 1] + " " + fa(c.g.gy); };
  // خواندن تاریخ شمسی یا میلادی از کادر؛ {c} یا {error} یا null برای خالی
  C.read = function (text) {
    if (!String(text).trim()) return null;
    var p = D.parse(String(text).trim(), "auto");
    if (p.error) return { error: p.error };
    try { return { c: D.convert(p) }; } catch (e) { return { error: "تاریخ خارج از بازه‌ی تقویم است." }; }
  };

  /* ---------- قمری (محاسبه‌ی ام‌القرا + تنظیم دستی) ---------- */
  var HF;
  function hraw(num) {
    HF = HF || new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
    var o = {}; HF.formatToParts(new Date(num * 864e5 + 432e5)).forEach(function (p) { o[p.type] = parseInt(p.value, 10); });
    return { y: o.year || o.relatedYear, m: o.month, d: o.day };
  }
  C.hijri = function (num, adj) { return hraw(num + (adj || 0)); };
  C.fh = function (h) { return fa(h.d) + " " + C.HM[h.m - 1] + " " + fa(h.y); };
  C.fromHijri = function (y, m, d, adj) {
    // برآورد از میانگین ماه قمری و جست‌وجوی روز دقیق
    var est = -492148 + Math.round((y - 1) * 354.367 + (m - 1) * 29.5306 + d - 1), i, h;
    for (i = -45; i <= 45; i++) { h = C.hijri(est + i, adj); if (h.y === y && h.m === m && h.d === d) return C.byNum(est + i); }
    return null;
  };

  /* ---------- تعطیلات ---------- */
  var SOLAR = { "1/1": "نوروز", "1/2": "نوروز", "1/3": "نوروز", "1/4": "نوروز", "1/12": "روز جمهوری اسلامی", "1/13": "روز طبیعت", "3/14": "رحلت امام خمینی", "3/15": "قیام ۱۵ خرداد", "11/22": "پیروزی انقلاب", "12/29": "ملی شدن صنعت نفت" };
  var LUNAR = { "1/9": "تاسوعا", "1/10": "عاشورا", "2/20": "اربعین", "2/28": "رحلت پیامبر و شهادت امام حسن", "3/8": "شهادت امام حسن عسکری", "3/17": "میلاد پیامبر و امام صادق", "6/3": "شهادت حضرت فاطمه", "7/13": "ولادت امام علی", "7/27": "مبعث", "8/15": "نیمه‌ی شعبان", "9/21": "شهادت امام علی", "10/1": "عید فطر", "10/2": "تعطیل عید فطر", "10/25": "شهادت امام صادق", "12/10": "عید قربان", "12/18": "عید غدیر" };
  C.holiday = function (c, o) {
    var s = SOLAR[c.j.jm + "/" + c.j.jd];
    if (s) return s;
    if (o && o.lunar) {
      var h = C.hijri(c.num, o.adj);
      if (LUNAR[h.m + "/" + h.d]) return LUNAR[h.m + "/" + h.d] + " (تقریبی)";
      if (h.m === 2 && C.hijri(c.num + 1, o.adj).m === 3) return "شهادت امام رضا (تقریبی)";
    }
    if (o && o.extra && o.extra[c.num]) return o.extra[c.num];
    return "";
  };
  // هر خط: تاریخ و (اختیاری) نام
  C.extra = function (text) {
    var map = {}, bad = [];
    PX.lines(text || "").forEach(function (l) {
      if (!l.trim()) return;
      var m = PX.en(l).match(/\d+\s*[\/\-.]\s*\d+\s*[\/\-.]\s*\d+/), r = m && C.read(m[0]);
      if (r && r.c) map[r.c.num] = l.replace(/[\d۰-۹٠-٩]+\s*[\/\-.]\s*[\d۰-۹٠-٩]+\s*[\/\-.]\s*[\d۰-۹٠-٩]+/, "").trim() || "تعطیل افزوده";
      else bad.push(l.trim());
    });
    return { map: map, bad: bad };
  };
  // روز کاری است؟ o: {thu:true یعنی پنجشنبه هم تعطیل, hol:true, lunar, adj, extra}
  C.off = function (c, o) {
    if (c.wd === 5) return "جمعه";
    if (o.thu && c.wd === 4) return "پنجشنبه";
    return o.hol ? C.holiday(c, o) : "";
  };

  /* ---------- فاصله ---------- */
  C.ymd = function (d) { return [[d.years, "سال"], [d.months, "ماه"], [d.rest, "روز"]].filter(function (p) { return p[0]; }).map(function (p) { return fa(p[0]) + " " + p[1]; }).join(" و ") || "صفر روز"; };

  /* ---------- تقویم گوشی (ics) ---------- */
  function esc(s) { return String(s).replace(/\\/g, "\\\\").replace(/[;,]/g, "\\$&").replace(/\r?\n/g, "\\n"); }
  function z(n) { return new Date(n).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""); }
  // events: [{title, num}] تمام‌روز، یا [{title, at(ms)}] لحظه‌ای؛ alarmDays یادآور
  C.ics = function (events, alarmDays) {
    var out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//pptsaz.ir//calendar tools//FA", "CALSCALE:GREGORIAN"];
    events.forEach(function (e, i) {
      out.push("BEGIN:VEVENT", "UID:" + Date.now() + "-" + i + "@pptsaz.ir", "DTSTAMP:" + z(Date.now()), "SUMMARY:" + esc(e.title));
      if (e.at != null) out.push("DTSTART:" + z(e.at), "DTEND:" + z(e.at + 36e5));
      else { var d = function (n) { return C.fg(C.byNum(n)).replace(/-/g, ""); }; out.push("DTSTART;VALUE=DATE:" + d(e.num), "DTEND;VALUE=DATE:" + d(e.num + 1)); }
      if (alarmDays) out.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + esc(e.title), "TRIGGER:-P" + alarmDays + "D", "END:VALARM");
      out.push("END:VEVENT");
    });
    out.push("END:VCALENDAR");
    return out.join("\r\n") + "\r\n";
  };

  /* ---------- اوقات شرعی (روش مؤسسه‌ی ژئوفیزیک دانشگاه تهران) ---------- */
  var R = Math.PI / 180;
  function fix(a, m) { a = a % m; return a < 0 ? a + m : a; }
  function sun(jd) {
    var d = jd - 2451545.0, g = fix(357.529 + 0.98560028 * d, 360), q = fix(280.459 + 0.98564736 * d, 360),
      L = fix(q + 1.915 * Math.sin(g * R) + 0.020 * Math.sin(2 * g * R), 360), e = 23.439 - 0.00000036 * d,
      RA = fix(Math.atan2(Math.cos(e * R) * Math.sin(L * R), Math.cos(L * R)) / R / 15, 24),
      eq = q / 15 - RA;
    if (eq > 12) eq -= 24; if (eq < -12) eq += 24;
    return { dec: Math.asin(Math.sin(e * R) * Math.sin(L * R)) / R, eq: eq };
  }
  C.prayer = function (num, lat, lng, tz) {
    var jd0 = num + 2440587.5 - lng / 360; // ظهر تقریبی محلی از این‌جا سنجیده می‌شود
    function noon(t) { return fix(12 - sun(jd0 + t / 24).eq, 24); }
    // زمانی که خورشید angle درجه زیر افق است؛ sign: -1 پیش از ظهر، 1 پس از ظهر
    function at(angle, sign, guess) {
      var t = guess, i;
      for (i = 0; i < 3; i++) {
        var dec = sun(jd0 + t / 24).dec,
          x = (-Math.sin(angle * R) - Math.sin(dec * R) * Math.sin(lat * R)) / (Math.cos(dec * R) * Math.cos(lat * R));
        if (x < -1 || x > 1) return NaN;
        t = noon(t) + sign * Math.acos(x) / R / 15;
      }
      return t;
    }
    var k = tz - lng / 15;
    var r = { fajr: at(17.7, -1, 5), sunrise: at(0.833, -1, 6), dhuhr: noon(12), sunset: at(0.833, 1, 18), maghrib: at(4.5, 1, 18.5) };
    var next = C.prayerFajr(num + 1, lat, lng);
    r.midnight = r.sunset + (next + 24 - r.sunset) / 2;
    Object.keys(r).forEach(function (n) { r[n] = fix(r[n] + k, 24); });
    return r;
  };
  C.prayerFajr = function (num, lat, lng) {
    var jd0 = num + 2440587.5 - lng / 360, t = 5, i;
    for (i = 0; i < 3; i++) { var s = sun(jd0 + t / 24), x = (-Math.sin(17.7 * R) - Math.sin(s.dec * R) * Math.sin(lat * R)) / (Math.cos(s.dec * R) * Math.cos(lat * R)); if (x < -1 || x > 1) return NaN; t = fix(12 - s.eq, 24) - Math.acos(x) / R / 15; }
    return t;
  };
  C.hm = function (h) { if (isNaN(h)) return "—"; var m = Math.round(h * 60) % 1440; return fa(PX.pad2(Math.floor(m / 60)) + ":" + PX.pad2(m % 60)); };

  /* ---------- ابجد ---------- */
  var ORD = "ابجدهوزحطیکلمنسعفصقرشتثخذضظغ", VAL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
  var SAME = { "پ": "ب", "چ": "ج", "ژ": "ز", "گ": "ک", "آ": "ا", "أ": "ا", "إ": "ا", "ٱ": "ا", "ء": "ا", "ؤ": "و", "ئ": "ی", "ي": "ی", "ى": "ی", "ك": "ک", "ة": "ه", "ۀ": "ه", "ە": "ه", "ہ": "ه" };
  C.abjad = function (text, o) {
    o = o || {};
    var words = [], total = { kabir: 0, saghir: 0, ord: 0, n: 0 };
    String(text).split(/[\s\u200c]+/).forEach(function (w) {
      var item = { word: w, letters: [], kabir: 0 };
      Array.from(w).forEach(function (ch) {
        var b = SAME[ch] || ch, i = ORD.indexOf(b);
        if (i < 0) return;
        var v = VAL[i];
        if (ch === "آ" && o.madd) v = 2;
        item.letters.push([ch, v]); item.kabir += v; total.saghir += v % 12; total.ord += i + 1; total.n++;
      });
      if (item.letters.length) { words.push(item); total.kabir += item.kabir; }
    });
    var r = total.kabir; while (r > 9) r = String(r).split("").reduce(function (a, b) { return a + +b; }, 0);
    total.root = r; total.words = words;
    return total;
  };

  /* ---------- رابط ---------- */
  C.kv = function (rows) {
    return PX.el("div", { "class": "tablewrap" }, [PX.el("table", { "class": "kv" }, [PX.el("tbody", {}, rows.filter(Boolean).map(function (r) { return PX.el("tr", {}, [PX.el("th", { text: r[0] }), PX.el("td", { text: r[1] })]); }))])]);
  };
  C.table = function (head, rows) {
    return PX.el("div", { "class": "tablewrap scroll" }, [PX.el("table", {}, [PX.el("thead", {}, [PX.el("tr", {}, head.map(function (h) { return PX.el("th", { text: h }); }))]), PX.el("tbody", {}, rows.map(function (r) { return PX.el("tr", {}, r.map(function (v) { return PX.el("td", { text: v }); })); }))])]);
  };
  C.big = function (t, sub) { return PX.el("div", { "class": "result" }, [PX.el("div", { "class": "big", text: t }), sub ? PX.el("div", { "class": "muted", text: sub }) : ""]); };
  C.err = function (t) { return PX.el("p", { "class": "msg err", text: t }); };
  C.btn = function (label, fn, primary) { var b = PX.el("button", { type: "button", "class": (primary ? "" : "alt ") + "mini", "data-nogate": "", text: label }); b.onclick = fn; return b; };
  C.btns = function (list) { return PX.el("div", { "class": "btns" }, list); };
  C.on = function (id, fn) { var e = PX.$(id); if (e) e.addEventListener("click", fn); };
  C.csv = function (rows) { return rows.map(function (r) { return r.map(function (v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(","); }).join("\r\n"); };
})();
