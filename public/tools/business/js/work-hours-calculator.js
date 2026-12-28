/* ساعت کاری: ورود، خروج و استراحت هر روز؛ نرخ و ضریب اضافه‌کاری را کاربر وارد می‌کند. همه‌چیز به دقیقه حساب می‌شود. */
(function () {
  "use strict";
  // «۸»، «8:30»، «0830» ← دقیقه از نیمه‌شب، یا null
  function clock(s) {
    var t = PX.en(String(s || "")).trim(), m = /^(\d{1,2})(?:\s*[:٫.]\s*(\d{2}))?$/.exec(t) || /^(\d{1,2})(\d{2})$/.exec(t);
    if (!m) return null;
    var h = +m[1], n = +(m[2] || 0);
    return n < 60 && (h < 24 || (h === 24 && !n)) ? h * 60 + n : null;
  }
  // خروجِ کوچک‌تر از ورود یعنی شیفت شب (تا روز بعد)
  function day(start, end, rest, limit) {
    var a = clock(start), b = clock(end);
    if (a == null || b == null) return null;
    var span = b - a; if (span < 0) span += 1440;
    var worked = span - rest;
    if (worked < 0) return null;
    var over = limit > 0 ? Math.max(0, worked - limit) : 0;
    return { worked: worked, regular: worked - over, over: over };
  }
  PX.logic.hours = { clock: clock, day: day };
  if (typeof document === "undefined" || !PX.$("rate")) return;
  var $ = PX.$, v = BZ.val;
  var FIELDS = ["who", "rate", "currency", "limit", "factor"];
  TX.persist("hours", FIELDS);
  var rows = BZ.rows("rows", "hours-rows", [{ k: "day", label: "روز یا تاریخ" }, { k: "in", label: "ورود (۸:۰۰)" }, { k: "out", label: "خروج (۱۶:۳۰)" }, { k: "rest", label: "استراحت (دقیقه)" }], draw);
  function num(s) { var n = parseFloat(PX.en(String(s || "")).replace(/[,٬،\s]/g, "").replace("٫", ".")); return isFinite(n) && n >= 0 ? n : 0; }
  function hm(min) { return PX.fa(Math.floor(min / 60) + ":" + PX.pad2(min % 60)); }
  function money(n) { return PX.fa(PX.sep(String(Math.round(n)), "٬")); }
  function data() {
    var limit = Math.round(num(v("limit")) * 60), rate = num(v("rate")), factor = v("factor") ? num(v("factor")) : 1;
    var out = [], bad = 0, reg = 0, over = 0, days = 0;
    rows.get().forEach(function (r) {
      if (!String(r.in || "").trim() && !String(r.out || "").trim()) return;
      var d = day(r.in, r.out, Math.round(num(r.rest)), limit);
      if (!d) { bad++; return; }
      days++; reg += d.regular; over += d.over;
      out.push({ day: r.day || "", in: clock(r.in), out: clock(r.out), rest: Math.round(num(r.rest)), d: d });
    });
    var payReg = reg / 60 * rate, payOver = over / 60 * rate * factor;
    return { list: out, bad: bad, days: days, reg: reg, over: over, rate: rate, factor: factor, limit: limit, payReg: payReg, payOver: payOver, pay: Math.round(payReg) + Math.round(payOver) };
  }
  var HEAD = ["روز", "ورود", "خروج", "استراحت (دقیقه)", "کارکرد", "اضافه‌کاری"];
  function table(d) { return d.list.map(function (x) { return [PX.fa(x.day), hm(x.in), hm(x.out), PX.fa(x.rest), hm(x.d.worked), hm(x.d.over)]; }); }
  function summary(d) {
    var c = v("currency"), o = [["روز کاری", PX.fa(d.days)], ["جمع کارکرد", hm(d.reg + d.over)]];
    if (d.limit) o.push(["ساعت عادی", hm(d.reg)], ["اضافه‌کاری", hm(d.over)]);
    if (d.rate) {
      if (d.over) o.push(["مزد عادی", money(d.payReg) + " " + c], ["مزد اضافه‌کاری", money(d.payOver) + " " + c]);
      o.push(["جمع مزد", money(d.pay) + " " + c]);
    }
    return o;
  }
  function draw() {
    var d = data(), s = $("view");
    PX.stats("stat", d.days ? summary(d) : []);
    s.textContent = ""; s.hidden = !d.days;
    s.appendChild(BZ.el("h3", "", "کارکرد" + (v("who") ? " — " + v("who") : "")));
    s.appendChild(BZ.table(HEAD, table(d)));
    var sum = BZ.table(["شرح", "مقدار"], summary(d)); sum.style.marginTop = "10px"; s.appendChild(sum);
    PX.msg(d.bad ? PX.fa(d.bad) + " ردیف ساعت ناقص یا نامعتبر دارد و حساب نشد." : "", d.bad ? "err" : "");
  }
  $("add").onclick = function () { rows.add(); };
  $("week").onclick = function () { rows.set(["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه"].map(function (n) { return { day: n }; })); };
  $("print").onclick = function () { draw(); TE.print([$("view")]); };
  $("csv").onclick = function () {
    var d = data();
    PX.download("work-hours.csv", TX.csv([HEAD].concat(table(d), [[]], summary(d))), "text/csv", true);
  };
  $("smp").onclick = function () {
    [["rate", "۱۰۰۰۰۰"], ["limit", "۸"], ["factor", "۱٫۵"]].forEach(function (x) { $(x[0]).value = x[1]; PX.fire($(x[0])); });
    rows.set([{ day: "شنبه", "in": "۸:۰۰", out: "۱۶:۳۰", rest: "۳۰" }, { day: "یکشنبه", "in": "۸:۰۰", out: "۱۸:۰۰", rest: "۳۰" }, { day: "دوشنبه", "in": "۲۲:۰۰", out: "۶:۰۰", rest: "۰" }]);
    draw();
  };
  $("clr").onclick = function () { FIELDS.forEach(function (k) { if (k !== "currency") { $(k).value = ""; PX.fire($(k)); } }); rows.set([]); draw(); };
  PX.watch(FIELDS, draw, 200);
  draw();
})();
