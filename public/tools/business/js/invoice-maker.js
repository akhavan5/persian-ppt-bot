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
  PX.logic.invoice = { calc: calc };
  if (typeof document === "undefined" || !PX.$("seller")) return;
  var $ = PX.$, v = BZ.val, logo = "";
  var FIELDS = ["kind", "number", "date", "seller", "sellerinfo", "buyer", "buyerinfo", "currency", "discount", "dtype", "tax", "notes"];
  TX.persist("invoice", FIELDS);
  BZ.dateDefault("date");
  var rows = BZ.rows("rows", "invoice-rows", [{ k: "name", label: "شرح کالا یا خدمت", wide: true }, { k: "qty", label: "تعداد" }, { k: "unit", label: "واحد" }, { k: "price", label: "مبلغ واحد" }], draw);
  // «۱٬۲۵۰٬۰۰۰» و «2.5» را می‌خواند
  function num(s) { var n = parseFloat(PX.en(String(s || "")).replace(/[,٬،\s]/g, "").replace("٫", ".")); return isFinite(n) && n >= 0 ? n : 0; }
  function money(n) { return PX.fa(PX.sep(String(n), "٬")); }
  function data() {
    var items = rows.get().map(function (r) { return { name: r.name || "", unit: r.unit || "", qty: String(r.qty || "").trim() ? num(r.qty) : 1, price: num(r.price) }; });
    var t = calc(items, num(v("discount")), v("dtype") === "pct", num(v("tax")));
    var words = "";
    if (t.total > 0 && PX.logic.n2w) try { words = PX.logic.n2w.toWords(String(t.total), { unit: v("currency"), oneK: true }); } catch (e) {}
    var sum = [["جمع کل", t.sub]];
    if (t.off) sum.push(["تخفیف", t.off]);
    if (t.tax) sum.push(["مالیات و عوارض (" + PX.fa(num(v("tax"))) + "٪)", t.tax]);
    sum.push(["مبلغ قابل پرداخت", t.total]);
    return {
      kind: v("kind"), items: items, t: t, words: words, sum: sum,
      meta: [["شماره", PX.fa(v("number"))], ["تاریخ", PX.fa(v("date"))]],
      parties: [["فروشنده", v("seller"), v("sellerinfo")], ["خریدار", v("buyer"), v("buyerinfo")]],
      rows: items.map(function (i, k) { return [PX.fa(k + 1), i.name, PX.fa(i.qty), i.unit, money(i.price), money(t.lines[k])]; }),
      notes: v("notes"),
    };
  }
  function head() { var c = v("currency"); return ["ردیف", "شرح", "تعداد", "واحد", "مبلغ واحد (" + c + ")", "مبلغ کل (" + c + ")"]; }
  function draw() {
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
    s.appendChild(BZ.table(head(), d.rows, [1]));
    var sum = BZ.table(["شرح", "مبلغ (" + v("currency") + ")"], d.sum.map(function (x) { return [x[0], money(x[1])]; }));
    sum.style.cssText = "width:60%;margin-inline-start:auto;margin-top:10px";
    s.appendChild(sum);
    if (d.words) s.appendChild(BZ.el("div", "sec", "به حروف: " + d.words));
    if (d.notes) BZ.add(s, BZ.el("div", "sec", "توضیحات"), BZ.el("div", "pre", d.notes));
    var signs = BZ.el("div", "signs"); signs.appendChild(BZ.el("div", "", "مهر و امضای فروشنده")); signs.appendChild(BZ.el("div", "", "امضای خریدار")); s.appendChild(signs);
  }
  $("add").onclick = function () { rows.add(); };
  $("print").onclick = function () { draw(); TE.print([$("view")]); };
  $("docx").onclick = function () {
    var d = data(), b = [{ title: d.kind }];
    d.meta.forEach(function (m) { b.push({ p: m[0] + ": " + (m[1] || "………") }); });
    d.parties.forEach(function (p) { b.push({ p: p[0] + ": " + p[1], bold: true }); if (p[2]) PX.lines(p[2]).forEach(function (l) { b.push({ p: PX.fa(l) }); }); });
    b.push({ head: head(), rows: d.rows, widths: [1, 5, 1.3, 1.3, 2.5, 2.8] });
    b.push({ head: ["شرح", "مبلغ (" + v("currency") + ")"], rows: d.sum.map(function (x) { return [x[0], money(x[1])]; }), widths: [2, 1] });
    if (d.words) b.push({ p: "به حروف: " + d.words, bold: true });
    if (d.notes) PX.lines(d.notes).forEach(function (l) { b.push({ p: l }); });
    b.push({ head: ["مهر و امضای فروشنده", "امضای خریدار"], rows: [["\n\n\n", "\n\n\n"]] });
    TE.docx("فاکتور.docx", b);
  };
  $("csv").onclick = function () {
    var d = data();
    var out = [["ردیف", "شرح", "تعداد", "واحد", "مبلغ واحد", "مبلغ کل"]].concat(d.items.map(function (i, k) { return [k + 1, i.name, i.qty, i.unit, i.price, d.t.lines[k]]; }), d.sum.map(function (x) { return ["", x[0], "", "", "", x[1]]; }));
    PX.download("invoice.csv", TX.csv(out), "text/csv", true);
  };
  BZ.image("logo", function (img, url) { logo = url; draw(); });
  $("smp").onclick = function () {
    var S = { number: "۱۰۲۴", seller: "فروشگاه نمونه", sellerinfo: "تلفن: ۰۲۱۱۲۳۴۵۶۷۸\nنشانی: تهران، خیابان نمونه", buyer: "شرکت خریدار", buyerinfo: "", discount: "۵", dtype: "pct", tax: "", notes: "اعتبار قیمت‌ها: یک هفته." };
    Object.keys(S).forEach(function (k) { $(k).value = S[k]; PX.fire($(k)); });
    rows.set([{ name: "طراحی پوستر", qty: "۲", unit: "عدد", price: "۱۵۰۰۰۰۰" }, { name: "چاپ رنگی A4", qty: "۱۰۰", unit: "برگ", price: "۱۲۰۰۰" }]);
    draw();
  };
  $("clr").onclick = function () {
    ["number", "date", "seller", "sellerinfo", "buyer", "buyerinfo", "discount", "tax", "notes"].forEach(function (k) { $(k).value = ""; PX.fire($(k)); });
    BZ.dateDefault("date"); $("logo").value = ""; logo = ""; rows.set([]); PX.msg("");
  };
  PX.watch(FIELDS, draw, 200);
  draw();
})();
