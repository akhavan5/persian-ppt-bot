/* فاکتور و پیش‌فاکتور: جمع ردیف‌ها، تخفیف، مالیات با نرخ کاربر، مبلغ به حروف، چاپ/PDF، Word و CSV. */
(function () {
  "use strict";
  // items: [{qty, price}] ؛ مبلغ‌ها عدد صحیحِ واحد پول‌اند و گرد می‌شوند
  function calc(items, discount, discountPct, taxPct) {
    var lines = items.map(function (i) { return Math.round(i.qty * i.price); });
    var sub = lines.reduce(function (s, x) { return s + x; }, 0);
    var off = Math.min(sub, Math.max(0, Math.round(discountPct ? sub * discount / 100 : discount)));
    var tax = Math.round((sub - off) * Math.max(0, taxPct) / 100);
    return { lines: lines, sub: sub, off: off, tax: tax, total: sub - off + tax };
  }
  // سهم هر ردیف از تخفیف کل، به‌نسبت مبلغ؛ جمع سهم‌ها دقیقاً برابر تخفیف است. مالیات فقط روی ردیف‌های مشمول
  function calcLines(items, discount, discountPct, taxPct) {
    var t = calc(items, discount, discountPct, 0), done = 0, run = 0;
    t.rows = t.lines.map(function (amount, i) {
      run += amount;
      var upto = t.sub ? Math.round(t.off * run / t.sub) : 0, off = upto - done; done = upto;
      var after = amount - off, tax = items[i].exempt ? 0 : Math.round(after * Math.max(0, taxPct) / 100);
      return { amount: amount, off: off, after: after, tax: tax, total: after + tax };
    });
    t.tax = t.rows.reduce(function (s, r) { return s + r.tax; }, 0);
    t.total = t.sub - t.off + t.tax;
    return t;
  }
  // رقم کنترل کد ملی (۱۰ رقم)
  function nationalCode(c) {
    if (!/^\d{10}$/.test(c) || /^(\d)\1{9}$/.test(c)) return false;
    var s = 0; for (var i = 0; i < 9; i++) s += +c[i] * (10 - i);
    var r = s % 11; return +c[9] === (r < 2 ? r : 11 - r);
  }
  // رقم کنترل شناسه‌ی ملی اشخاص حقوقی (۱۱ رقم)
  function legalId(c) {
    if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
    var k = [29, 27, 23, 19, 17], d = +c[9] + 2, s = 0;
    for (var i = 0; i < 10; i++) s += (+c[i] + d) * k[i % 5];
    var r = s % 11; return +c[10] === (r === 10 ? 0 : r);
  }
  PX.logic.invoice = { calc: calc, calcLines: calcLines, nationalCode: nationalCode, legalId: legalId };
  if (typeof document === "undefined" || !PX.$("seller")) return;
  var $ = PX.$, v = BZ.val, logo = "";
  var PARTY = ["type", "nid", "eco", "zip"];
  var FIELDS = ["official", "settle", "stype", "snid", "seco", "szip", "btype", "bnid", "beco", "bzip", "kind", "number", "date", "seller", "sellerinfo", "buyer", "buyerinfo", "currency", "discount", "dtype", "tax", "notes"];
  TX.persist("invoice", FIELDS);
  BZ.dateDefault("date");
  var rows = BZ.rows("rows", "invoice-rows", [{ k: "name", label: "شرح کالا یا خدمت", wide: true }, { k: "code", label: "شناسه‌ی کالا (۱۳ رقم)", cls: "offonly" }, { k: "qty", label: "تعداد" }, { k: "unit", label: "واحد" }, { k: "price", label: "مبلغ واحد" }, { k: "vat", label: "مالیات", cls: "offonly", opts: [["yes", "مشمول"], ["no", "معاف"]] }], draw);
  // «۱٬۲۵۰٬۰۰۰» و «2.5» را می‌خواند
  function num(s) { var n = parseFloat(PX.en(String(s || "")).replace(/[,٬،\s]/g, "").replace("٫", ".")); return isFinite(n) && n >= 0 ? n : 0; }
  function money(n) { return PX.fa(PX.sep(String(n), "٬")); }
  function official() { return $("official").checked; }
  function show() {
    Array.prototype.forEach.call(document.querySelectorAll(".maker .offonly"), function (e) { e.hidden = !official(); });
  }
  function digits(id) { return PX.en(v(id)).replace(/[\s\-]/g, ""); }
  // کاستی‌های فاکتور رسمی
  function problems(d) {
    var o = [];
    [["s", "فروشنده", v("seller")], ["b", "خریدار", v("buyer")]].forEach(function (p) {
      var x = p[0], who = p[1], legal = $(x + "type").value === "legal", nid = digits(x + "nid"), eco = digits(x + "eco"), zip = digits(x + "zip");
      if (!p[2]) o.push("نام " + who + " خالی است.");
      var label = (legal ? "شناسه‌ی ملی " : "کد ملی ") + who;
      if (!nid) o.push(label + " خالی است.");
      else if (!(legal ? legalId(nid) : nationalCode(nid))) o.push(label + " درست نیست (رقم کنترل نمی‌خواند).");
      if (!eco) o.push("شماره‌ی اقتصادی " + who + " خالی است.");
      else if (!/^\d{11,14}$/.test(eco)) o.push("شماره‌ی اقتصادی " + who + " باید ۱۱ تا ۱۴ رقم باشد.");
      if (!/^\d{10}$/.test(zip)) o.push("کد پستی " + who + " باید ۱۰ رقم باشد.");
    });
    if (!v("number")) o.push("شماره‌ی فاکتور خالی است.");
    d.items.forEach(function (i, k) {
      var n = "ردیف " + PX.fa(k + 1) + ": ";
      if (!/^\d{13}$/.test(i.code)) o.push(n + "شناسه‌ی کالا یا خدمت ۱۳ رقمی نیست.");
      if (!i.name) o.push(n + "شرح خالی است.");
      if (!i.unit) o.push(n + "واحد اندازه‌گیری خالی است.");
      if (!i.price) o.push(n + "مبلغ واحد صفر است.");
    });
    if (!d.items.length) o.push("هیچ قلمی وارد نشده است.");
    return o;
  }
  function data() {
    var items = rows.get().map(function (r) { return { name: r.name || "", unit: r.unit || "", qty: String(r.qty || "").trim() ? num(r.qty) : 1, price: num(r.price), code: PX.en(r.code || "").replace(/\s/g, ""), exempt: official() && r.vat === "no" }; });
    var t = calcLines(items, num(v("discount")), v("dtype") === "pct", num(v("tax")));
    var words = "";
    if (t.total > 0 && PX.logic.n2w) try { words = PX.logic.n2w.toWords(String(t.total), { unit: v("currency"), oneK: true }); } catch (e) {}
    var sum = [["جمع کل", t.sub]];
    if (t.off) sum.push(["تخفیف", t.off]);
    if (t.tax) sum.push(["مالیات و عوارض (" + PX.fa(num(v("tax"))) + "٪)", t.tax]);
    sum.push(["مبلغ قابل پرداخت", t.total]);
    var party = function (x, name) {
      var legal = $(x + "type").value === "legal";
      return [["نام", name], [legal ? "شناسه‌ی ملی" : "کد ملی", v(x + "nid")], ["شماره‌ی اقتصادی", v(x + "eco")], ["کد پستی", v(x + "zip")]]
        .filter(function (p) { return p[1]; }).map(function (p) { return p[0] + ": " + PX.fa(p[1]); }).join(" — ");
    };
    var off = official();
    return {
      official: off,
      kind: v("kind"), items: items, t: t, words: words, sum: sum,
      meta: [["شماره", PX.fa(v("number"))], ["تاریخ", PX.fa(v("date"))]],
      parties: [["فروشنده", off ? party("s", v("seller")) : v("seller"), v("sellerinfo")], ["خریدار", off ? party("b", v("buyer")) : v("buyer"), v("buyerinfo")]],
      items: items,
      rows: items.map(function (i, k) {
        var r = t.rows[k];
        if (!off) return [PX.fa(k + 1), i.name, PX.fa(i.qty), i.unit, money(i.price), money(r.amount)];
        return [PX.fa(k + 1), PX.fa(i.code), i.name, PX.fa(i.qty), i.unit, money(i.price), money(r.amount), money(r.off), money(r.after), i.exempt ? "معاف" : money(r.tax), money(r.total)];
      }),
      notes: v("notes"),
    };
  }
  function head() { var c = v("currency"); if (official()) return ["ردیف", "شناسه‌ی کالا", "شرح", "تعداد", "واحد", "مبلغ واحد", "مبلغ کل", "تخفیف", "پس از تخفیف", "مالیات و عوارض", "جمع (" + c + ")"];
    return ["ردیف", "شرح", "تعداد", "واحد", "مبلغ واحد (" + c + ")", "مبلغ کل (" + c + ")"]; }
  function draw() {
    show();
    var d = data(), s = $("view");
    s.textContent = "";
    var top = BZ.el("div", "dhead"), who = BZ.el("div", "dmeta"), meta = BZ.el("div", "dmeta");
    if (logo) who.appendChild(PX.el("img", { src: logo, alt: "لوگو" }));
    d.meta.forEach(function (m) { meta.appendChild(BZ.el("div", "", m[0] + ": " + (m[1] || "………"))); });
    s.appendChild(BZ.add(top, who, BZ.el("h3", "", d.kind), meta));
    d.parties.forEach(function (p) {
      s.appendChild(BZ.el("div", "sec", p[0] + ": " + p[1]));
      if (p[2]) s.appendChild(BZ.el("div", "pre", PX.fa(p[2])));
    });
    s.appendChild(BZ.table(head(), d.rows, [d.official ? 2 : 1]));
    if (d.official) s.appendChild(BZ.el("div", "sec", "روش تسویه: " + v("settle")));
    var sum = BZ.table(["شرح", "مبلغ (" + v("currency") + ")"], d.sum.map(function (x) { return [x[0], money(x[1])]; }));
    sum.style.cssText = "width:60%;margin-inline-start:auto;margin-top:10px";
    s.appendChild(sum);
    if (d.words) s.appendChild(BZ.el("div", "sec", "به حروف: " + d.words));
    if (d.notes) BZ.add(s, BZ.el("div", "sec", "توضیحات"), BZ.el("div", "pre", d.notes));
    var signs = BZ.el("div", "signs"); signs.appendChild(BZ.el("div", "", "مهر و امضای فروشنده")); signs.appendChild(BZ.el("div", "", "امضای خریدار")); s.appendChild(signs);
    var box = $("check"), p = d.official ? problems(d) : [];
    box.hidden = !d.official; box.textContent = "";
    if (d.official) {
      box.appendChild(BZ.el("strong", "", p.length ? "پیش از ثبت در کارپوشه، این‌ها را کامل کن (" + PX.fa(p.length) + "):" : "قلم‌های بررسی‌شده کامل‌اند ✓"));
      box.appendChild(PX.el("ul", {}, p.slice(0, 12).map(function (x) { return BZ.el("li", "", x); })));
    }
  }
  $("add").onclick = function () { rows.add(); show(); };
  $("print").onclick = function () { draw(); TE.print([$("view")], official()); };
  $("docx").onclick = function () {
    var d = data(), b = [{ title: d.kind }];
    d.meta.forEach(function (m) { b.push({ p: m[0] + ": " + (m[1] || "………") }); });
    d.parties.forEach(function (p) { b.push({ p: p[0] + ": " + p[1], bold: true }); if (p[2]) PX.lines(p[2]).forEach(function (l) { b.push({ p: PX.fa(l) }); }); });
    b.push({ head: head(), rows: d.rows, widths: d.official ? [1, 3, 4, 1.2, 1.2, 2.2, 2.4, 2, 2.4, 2.2, 2.6] : [1, 5, 1.3, 1.3, 2.5, 2.8] });
    if (d.official) b.push({ p: "روش تسویه: " + v("settle"), bold: true });
    b.push({ head: ["شرح", "مبلغ (" + v("currency") + ")"], rows: d.sum.map(function (x) { return [x[0], money(x[1])]; }), widths: [2, 1] });
    if (d.words) b.push({ p: "به حروف: " + d.words, bold: true });
    if (d.notes) PX.lines(d.notes).forEach(function (l) { b.push({ p: l }); });
    b.push({ head: ["مهر و امضای فروشنده", "امضای خریدار"], rows: [["\n\n\n", "\n\n\n"]] });
    TE.docx("فاکتور.docx", b, d.official);
  };
  $("csv").onclick = function () {
    var d = data();
    var out = d.official
      ? [["ردیف", "شناسه کالا", "شرح", "تعداد", "واحد", "مبلغ واحد", "مبلغ قبل از تخفیف", "تخفیف", "مبلغ بعد از تخفیف", "نرخ مالیات", "مالیات و عوارض", "مبلغ کل"]].concat(d.items.map(function (i, k) { var r = d.t.rows[k]; return [k + 1, i.code, i.name, i.qty, i.unit, i.price, r.amount, r.off, r.after, i.exempt ? 0 : num(v("tax")), r.tax, r.total]; }))
      : [["ردیف", "شرح", "تعداد", "واحد", "مبلغ واحد", "مبلغ کل"]].concat(d.items.map(function (i, k) { return [k + 1, i.name, i.qty, i.unit, i.price, d.t.rows[k].amount]; }), d.sum.map(function (x) { return ["", x[0], "", "", "", x[1]]; }));
    PX.download("invoice.csv", TX.csv(out), "text/csv", true);
  };
  BZ.image("logo", function (img, url) { logo = url; draw(); });
  $("smp").onclick = function () {
    var S = { number: "۱۰۲۴", seller: "فروشگاه نمونه", sellerinfo: "تلفن: ۰۲۱۱۲۳۴۵۶۷۸\nنشانی: تهران، خیابان نمونه", buyer: "شرکت خریدار", buyerinfo: "", discount: "۵", dtype: "pct", tax: "۱۰", stype: "legal", snid: "", seco: "", szip: "", btype: "legal", bnid: "", beco: "", bzip: "", notes: "اعتبار قیمت‌ها: یک هفته." };
    Object.keys(S).forEach(function (k) { $(k).value = S[k]; PX.fire($(k)); });
    rows.set([{ name: "طراحی پوستر", qty: "۲", unit: "عدد", price: "۱۵۰۰۰۰۰" }, { name: "چاپ رنگی A4", qty: "۱۰۰", unit: "برگ", price: "۱۲۰۰۰" }]);
    draw();
  };
  $("clr").onclick = function () {
    ["number", "date", "seller", "sellerinfo", "buyer", "buyerinfo", "discount", "tax", "notes", "snid", "seco", "szip", "bnid", "beco", "bzip"].forEach(function (k) { $(k).value = ""; PX.fire($(k)); });
    BZ.dateDefault("date"); $("logo").value = ""; logo = ""; rows.set([]); PX.msg("");
  };
  // با روشن کردن حالت رسمی، اگر نرخ خالی است نرخ متداول ۱۰٪ گذاشته می‌شود
  $("official").addEventListener("change", function () {
    if (official() && !v("tax")) { $("tax").value = "۱۰"; PX.fire($("tax")); }
    draw();
  });
  ["stype", "btype", "settle"].forEach(function (k) { $(k).addEventListener("change", draw); });
  PX.watch(FIELDS, draw, 200);
  draw();
})();
