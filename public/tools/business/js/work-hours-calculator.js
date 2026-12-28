/* ساعت کاری و مزد. دو حالت: «قانون کار» (ضریب‌های اضافه‌کاری، شب، جمعه، تعطیل و نوبت) و «نرخ دلخواه». همه‌چیز به دقیقه حساب می‌شود. */
(function () {
  "use strict";
  // حداقل مزد روزانه‌ی ۱۴۰۵ (ریال)، بخشنامه‌ی مزد شورای عالی کار. هر سال باید به‌روز شود.
  var LAW = { year: 1405, minDailyRial: 5541850, hoursPerDay: 22 / 3, dayMin: 440, over: 0.4, night: 0.35, friday: 0.4 };
  // «۸»، «8:30»، «0830» ← دقیقه از نیمه‌شب، یا null
  function clock(s) {
    var t = PX.en(String(s || "")).trim(), m = /^(\d{1,2})(?:\s*[:٫.]\s*(\d{2}))?$/.exec(t) || /^(\d{1,2})(\d{2})$/.exec(t);
    if (!m) return null;
    var h = +m[1], n = +(m[2] || 0);
    return n < 60 && (h < 24 || (h === 24 && !n)) ? h * 60 + n : null;
  }
  // دقیقه‌های بازه‌ی شب (۲۲ تا ۶)
  function nightIn(a, b) {
    return [[0, 360], [1320, 1800], [2760, 2880]].reduce(function (s, w) { return s + Math.max(0, Math.min(b, w[1]) - Math.max(a, w[0])); }, 0);
  }
  // type: normal | friday (جزو برنامه) | fridayx (جمعه‌ی مازاد) | holiday. خروجِ کوچک‌تر از ورود یعنی تا روز بعد
  function day(start, end, rest, limit, type) {
    var a = clock(start), b = clock(end);
    if (a == null || b == null) return null;
    if (b < a) b += 1440;
    var worked = b - a - rest;
    if (worked < 0) return null;
    var allOver = type === "fridayx" || type === "holiday";
    var over = allOver ? worked : limit > 0 ? Math.max(0, worked - limit) : 0;
    // استراحت اول از ساعت‌های روز کم می‌شود
    return { worked: worked, regular: worked - over, over: over, night: Math.min(nightIn(a, b), worked), friday: type === "friday" || type === "fridayx" ? worked : 0 };
  }
  // rate: مزد هر ساعت؛ shift: درصد نوبت‌کاری (۰ یعنی غیرنوبتی)
  function pay(t, rate, o) {
    var h = function (m) { return m / 60 * rate; };
    var r = { base: h(t.regular), over: h(t.over) * (1 + o.over), night: o.shift ? 0 : h(t.night) * o.night, friday: h(t.friday) * o.friday, shift: h(t.regular) * (o.shift || 0) };
    Object.keys(r).forEach(function (k) { r[k] = Math.round(r[k]); });
    r.total = r.base + r.over + r.night + r.friday + r.shift;
    return r;
  }
  PX.logic.hours = { LAW: LAW, clock: clock, day: day, pay: pay, nightIn: nightIn };
  if (typeof document === "undefined" || !PX.$("rate")) return;
  var $ = PX.$, v = BZ.val;
  var FIELDS = ["mode", "who", "basis", "wage", "rate", "currency", "limit", "shift", "factor"];
  TX.persist("hours2", FIELDS);
  var TYPES = [["normal", "روز عادی"], ["friday", "جمعه (جزو برنامه)"], ["fridayx", "جمعه‌ی مازاد"], ["holiday", "تعطیل رسمی"]];
  var rows = BZ.rows("rows", "hours-rows", [{ k: "day", label: "روز یا تاریخ" }, { k: "type", label: "نوع روز", opts: TYPES, cls: "lawonly" }, { k: "in", label: "ورود (۸:۰۰)" }, { k: "out", label: "خروج (۱۶:۳۰)" }, { k: "rest", label: "استراحت (دقیقه)" }], draw);
  function num(s) { var n = parseFloat(PX.en(String(s || "")).replace(/[,٬،\s]/g, "").replace("٫", ".")); return isFinite(n) && n >= 0 ? n : 0; }
  function hm(min) { return PX.fa(Math.floor(min / 60) + ":" + PX.pad2(min % 60)); }
  function money(n) { return PX.fa(PX.sep(String(Math.round(n)), "٬")); }
  function law() { return $("mode").value === "law"; }
  function minDaily() { return LAW.minDailyRial / (v("currency") === "تومان" ? 10 : 1); }
  // مزد هر ساعت در حالت قانون کار
  function hourly() {
    var basis = $("basis").value, w = num(v("wage"));
    if (basis === "min") return minDaily() / LAW.hoursPerDay;
    if (basis === "daily") return w / LAW.hoursPerDay;
    if (basis === "monthly") return w / 30 / LAW.hoursPerDay;
    return w;
  }
  function data() {
    var isLaw = law(), rate = isLaw ? hourly() : num(v("rate"));
    // «۷:۲۰» یا «۸٫۸»
    var limit = v("limit") ? (/:/.test(v("limit")) ? clock(v("limit")) || 0 : Math.round(num(v("limit")) * 60)) : isLaw ? LAW.dayMin : 0;
    var opt = isLaw ? { over: LAW.over, night: LAW.night, friday: LAW.friday, shift: num($("shift").value) / 100 } : { over: (v("factor") ? num(v("factor")) : 1) - 1, night: 0, friday: 0, shift: 0 };
    var out = [], bad = 0, long = 0, t = { worked: 0, regular: 0, over: 0, night: 0, friday: 0 };
    rows.get().forEach(function (r) {
      if (!String(r.in || "").trim() && !String(r.out || "").trim()) return;
      var type = isLaw ? r.type || "normal" : "normal", d = day(r.in, r.out, Math.round(num(r.rest)), limit, type);
      if (!d) { bad++; return; }
      Object.keys(t).forEach(function (k) { t[k] += d[k]; });
      // ماده‌ی ۵۹: اضافه‌کاریِ روز عادی حداکثر ۴ ساعت
      if (type === "normal" && d.over > 240) long++;
      out.push({ day: r.day || "", type: type, in: clock(r.in), out: clock(r.out), rest: Math.round(num(r.rest)), d: d });
    });
    return { law: isLaw, list: out, bad: bad, long: long, t: t, rate: rate, opt: opt, pay: pay(t, rate, opt), low: isLaw && $("basis").value !== "min" && rate > 0 && rate < minDaily() / LAW.hoursPerDay - 1 };
  }
  function head(d) { return d.law ? ["روز", "نوع", "ورود", "خروج", "استراحت", "کارکرد", "اضافه‌کاری", "شب"] : ["روز", "ورود", "خروج", "استراحت", "کارکرد", "اضافه‌کاری"]; }
  function table(d) {
    return d.list.map(function (x) {
      var label = TYPES.filter(function (o) { return o[0] === x.type; })[0][1];
      var r = [PX.fa(x.day), hm(x.in), hm(x.out), PX.fa(x.rest), hm(x.d.worked), hm(x.d.over)];
      if (d.law) { r.splice(1, 0, label); r.push(hm(x.d.night)); }
      return r;
    });
  }
  function summary(d) {
    var c = v("currency"), p = d.pay, o = [["روز کاری", PX.fa(d.list.length)], ["جمع کارکرد", hm(d.t.worked)]];
    var add = function (label, val) { if (val) o.push([label, money(val) + " " + c]); };
    if (d.t.over) o.push(["اضافه‌کاری", hm(d.t.over)]);
    if (d.law && d.t.night && !d.opt.shift) o.push(["ساعت شب‌کاری", hm(d.t.night)]);
    if (d.law && d.t.friday) o.push(["ساعت جمعه‌کاری", hm(d.t.friday)]);
    if (d.rate) {
      add("مزد هر ساعت", d.rate); add("مزد ساعت‌های عادی", p.base);
      add("اضافه‌کاری (با ضریب)", p.over); add("فوق‌العاده‌ی شب‌کاری", p.night); add("فوق‌العاده‌ی جمعه", p.friday); add("فوق‌العاده‌ی نوبت‌کاری", p.shift);
      add("جمع", p.total);
    }
    return o;
  }
  function show() {
    var isLaw = law(), basis = $("basis").value;
    Array.prototype.forEach.call(document.querySelectorAll(".maker .lawonly"), function (e) { e.hidden = !isLaw; });
    Array.prototype.forEach.call(document.querySelectorAll(".maker .freeonly"), function (e) { e.hidden = isLaw; });
    $("wagebox").hidden = !isLaw || basis === "min";
    $("limit").placeholder = isLaw ? "۷:۲۰ (۶ روز در هفته)" : "بدون سقف";
  }
  function draw() {
    show();
    var d = data(), s = $("view"), n = d.list.length;
    PX.stats("stat", n ? summary(d) : []);
    s.textContent = ""; s.hidden = !n;
    s.appendChild(BZ.el("h3", "", "کارکرد و مزد" + (v("who") ? " — " + v("who") : "")));
    s.appendChild(BZ.table(head(d), table(d)));
    var sum = BZ.table(["شرح", "مقدار"], summary(d)); sum.style.marginTop = "10px"; s.appendChild(sum);
    if (d.law) s.appendChild(BZ.el("p", "", "محاسبه بر پایه‌ی ضریب‌های قانون کار؛ حق مسکن، بن، حق اولاد، بیمه و مالیات در این مبلغ نیست."));
    var warn = [];
    if (d.bad) warn.push(PX.fa(d.bad) + " ردیف ساعت ناقص یا نامعتبر دارد و حساب نشد.");
    if (d.low) warn.push("مزد واردشده از حداقل مزد ۱۴۰۵ کمتر است (حداقل هر ساعت: " + money(minDaily() / LAW.hoursPerDay) + " " + v("currency") + ").");
    if (d.law && d.long) warn.push("در " + PX.fa(d.long) + " روز اضافه‌کاری بیش از ۴ ساعت است؛ سقف عادی ماده‌ی ۵۹ همین است.");
    PX.msg(warn.join(" "), warn.length ? "err" : "");
  }
  $("add").onclick = function () { rows.add(); show(); };
  $("week").onclick = function () { rows.set(["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه"].map(function (n) { return { day: n }; })); show(); };
  $("print").onclick = function () { draw(); TE.print([$("view")], true); };
  $("csv").onclick = function () {
    var d = data();
    PX.download("work-hours.csv", TX.csv([head(d)].concat(table(d), [[]], summary(d))), "text/csv", true);
  };
  $("smp").onclick = function () {
    [["mode", "law"], ["basis", "min"], ["shift", "0"], ["limit", ""]].forEach(function (x) { $(x[0]).value = x[1]; PX.fire($(x[0])); });
    rows.set([{ day: "شنبه", "in": "۸:۰۰", out: "۱۵:۵۰", rest: "۳۰" }, { day: "یکشنبه", "in": "۸:۰۰", out: "۱۸:۰۰", rest: "۳۰" }, { day: "دوشنبه", "in": "۲۲:۰۰", out: "۶:۰۰", rest: "۴۰" }, { day: "جمعه", type: "fridayx", "in": "۹:۰۰", out: "۱۳:۰۰", rest: "۰" }]);
    draw();
  };
  $("clr").onclick = function () { ["who", "wage", "rate", "limit", "factor"].forEach(function (k) { $(k).value = ""; PX.fire($(k)); }); rows.set([]); draw(); };
  PX.watch(FIELDS, draw, 200);
  ["mode", "basis", "shift", "currency"].forEach(function (k) { $(k).addEventListener("change", draw); });
  draw();
})();
